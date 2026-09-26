import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: any; userId: string };

async function exigirAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("is_admin", { _user_id: ctx.userId });
  if (!data) throw new Error("Apenas administradores podem atualizar as tabelas.");
}

const precosSchema = z.record(z.string(), z.number());
const aparelhoSchema = z.object({
  codigo: z.string(),
  categoria_mkt: z.string().nullable(),
  descricao: z.string(),
  descricao_sap: z.string().nullable(),
  marca: z.string(),
  modelo: z.string(),
  memoria: z.string().nullable(),
  cor: z.string().nullable(),
  preco_pre: z.number().nullable(),
  preco_base: z.number().nullable(),
  precos_planos: precosSchema,
  precos_trade_in: precosSchema,
  data_fim_oferta: z.string().nullable(),
  tecnologia: z.string().nullable(),
  seguro_completo: z.number().nullable(),
  seguro_roubo_furto: z.number().nullable(),
  seguro_quebra: z.number().nullable(),
});
const acessorioSchema = z.object({
  codigo: z.string(),
  categoria: z.string().nullable(),
  nome: z.string(),
  preco: z.number().nullable(),
  precos_planos: precosSchema,
  data_fim_oferta: z.string().nullable(),
});
const tabelaSchema = z.object({
  arquivo: z.string(),
  dataInicio: z.string().nullable(),
  aparelhos: z.array(aparelhoSchema),
  acessorios: z.array(acessorioSchema),
  referencia: z.record(z.string(), z.array(z.array(z.string()))),
});
type Tabela = z.infer<typeof tabelaSchema>;

function menorPreco(p: Record<string, number>) {
  const e = Object.entries(p).sort((a, b) => a[1] - b[1])[0];
  return e ? { preco: e[1], plano: e[0] } : null;
}

async function aplicar(ctx: Ctx, t: Pick<Tabela, "aparelhos" | "acessorios">, versaoId: string) {
  const sb = ctx.supabase;
  const linhas = t.aparelhos.map((a) => {
    const m = menorPreco(a.precos_planos);
    return {
      codigo: a.codigo,
      categoria_mkt: a.categoria_mkt,
      descricao_sap: a.descricao_sap,
      marca: a.marca,
      modelo: a.modelo,
      memoria: a.memoria,
      cor: a.cor,
      sku: a.codigo,
      preco_pre: a.preco_pre,
      preco_base: a.preco_base,
      preco_avulso: a.preco_pre,
      preco_com_plano: m?.preco ?? null,
      plano_referencia: m ? `a partir de (${m.plano})` : null,
      precos_planos: a.precos_planos,
      precos_trade_in: a.precos_trade_in,
      data_fim_oferta: a.data_fim_oferta,
      tecnologia: a.tecnologia,
      seguro_completo: a.seguro_completo,
      seguro_roubo_furto: a.seguro_roubo_furto,
      seguro_quebra: a.seguro_quebra,
      ativo: true,
      price_version_id: versaoId,
    };
  });
  for (let i = 0; i < linhas.length; i += 200) {
    const { error } = await sb.from("devices").upsert(linhas.slice(i, i + 200), { onConflict: "codigo" });
    if (error) throw new Error("Erro ao gravar aparelhos: " + error.message);
  }
  const codigos = t.aparelhos.map((a) => a.codigo);
  const { data: existentes } = await sb.from("devices").select("id, codigo").not("codigo", "is", null);
  const retirar = (existentes ?? []).filter((d: any) => !codigos.includes(d.codigo)).map((d: any) => d.id);
  if (retirar.length) await sb.from("devices").update({ ativo: false }).in("id", retirar);

  const aces = t.acessorios.map((a) => ({
    codigo: a.codigo,
    categoria: a.categoria,
    nome: a.nome,
    sku: a.codigo,
    preco: a.preco,
    precos_planos: a.precos_planos,
    data_fim_oferta: a.data_fim_oferta,
    ativo: true,
  }));
  for (let i = 0; i < aces.length; i += 200) {
    const { error } = await sb.from("accessories").upsert(aces.slice(i, i + 200), { onConflict: "codigo" });
    if (error) throw new Error("Erro ao gravar acessórios: " + error.message);
  }
  const codA = t.acessorios.map((a) => a.codigo);
  const { data: exA } = await sb.from("accessories").select("id, codigo").not("codigo", "is", null);
  const retA = (exA ?? []).filter((d: any) => !codA.includes(d.codigo)).map((d: any) => d.id);
  if (retA.length) await sb.from("accessories").update({ ativo: false }).in("id", retA);
  return { retirados: retirar.length };
}

export const aplicarTabelaPrecos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => tabelaSchema.parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    const { data: antes } = await sb.from("devices").select("codigo, precos_planos").not("codigo", "is", null);
    const mapa = new Map((antes ?? []).map((d: any) => [d.codigo, JSON.stringify(d.precos_planos ?? {})]));
    let novos = 0;
    let alterados = 0;
    for (const a of data.aparelhos) {
      if (!mapa.has(a.codigo)) novos++;
      else if (mapa.get(a.codigo) !== JSON.stringify(a.precos_planos)) alterados++;
    }
    const { data: versao, error } = await sb
      .from("price_table_versions")
      .insert({
        arquivo: data.arquivo,
        data_inicio: data.dataInicio && /^\d{4}-\d{2}-\d{2}$/.test(data.dataInicio) ? data.dataInicio : null,
        ativa: false,
        dados: { aparelhos: data.aparelhos, acessorios: data.acessorios, referencia: data.referencia },
        criado_por: context.userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { retirados } = await aplicar(context, data, versao.id);
    const resumo = { aparelhos: data.aparelhos.length, acessorios: data.acessorios.length, novos, alterados, retirados };
    await sb.from("price_table_versions").update({ ativa: false }).neq("id", versao.id);
    await sb.from("price_table_versions").update({ ativa: true, resumo }).eq("id", versao.id);
    await sb.from("audit_logs").insert({ user_id: context.userId, tabela: "price_table_versions", registro_id: versao.id, campo: "importacao", valor_novo: data.arquivo });
    return resumo;
  });

export const reativarTabelaPrecos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    const { data: v, error } = await sb.from("price_table_versions").select("id, dados").eq("id", data.id).single();
    if (error) throw new Error(error.message);
    const d = v.dados as Tabela;
    await aplicar(context, { aparelhos: d.aparelhos ?? [], acessorios: d.acessorios ?? [] }, v.id);
    await sb.from("price_table_versions").update({ ativa: false }).neq("id", v.id);
    await sb.from("price_table_versions").update({ ativa: true }).eq("id", v.id);
    return { ok: true };
  });

// ---------------- Mapa de ofertas (PDF) ----------------

const planoSchema = z.object({
  nome: z.string(),
  categoria: z.string().nullable().optional(),
  preco: z.number().nullable().optional(),
  preco_nao_fidelizado: z.number().nullable().optional(),
  preco_gross_migra: z.number().nullable().optional(),
  preco_portabilidade: z.number().nullable().optional(),
  preco_por_pessoa: z.number().nullable().optional(),
  gb: z.string().nullable().optional(),
  bonus: z.string().nullable().optional(),
  beneficios: z.string().nullable().optional(),
  foco_oferta: z.string().nullable().optional(),
  movimentacao: z.string().nullable().optional(),
  observacao: z.string().nullable().optional(),
});
export type PlanoExtraido = z.infer<typeof planoSchema>;

const PROMPT = `Você é um digitador. Transcreva TODOS os planos/ofertas que aparecem nestas páginas do PDF, sem exceção.
REGRAS OBRIGATÓRIAS:
- NÃO aplique nenhum filtro: não descarte nada por região, estado, UF, DDD, cidade, canal, vigência ou qualquer outro critério. Se a página não menciona região, o plano ENTRA na lista.
- UM item por plano (pelo NOME do plano). As variações de preço do MESMO plano ficam nos campos do mesmo item, não viram itens separados:
  - preco_nao_fidelizado: preço sem fidelidade;
  - preco_gross_migra: preço fidelizado para GROSS (linha nova) e MIGRA (migração);
  - preco_portabilidade: preço fidelizado para PORTABILIDADE;
  - preco: preço fidelizado principal (se houver só um preço fidelizado, use-o aqui e também em preco_gross_migra).
- Planos com franquias (GB) diferentes são planos diferentes e devem ter nomes diferentes (inclua o GB no nome se necessário).
- Inclua planos móveis (Controle, Pós, Black, Família), fibra/ultrafibra, TIM Live, fixo e combos.
Para cada plano devolva: nome, categoria, preco (número, ex.: 199.99), preco_nao_fidelizado, preco_gross_migra, preco_portabilidade, preco_por_pessoa, gb, bonus, beneficios, foco_oferta, movimentacao, observacao.
Se um valor não estiver legível use null, nunca invente. Responda só com JSON: {"planos":[...]}`;

const num = (v: unknown) => {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/[^0-9,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const txt = (v: unknown) => (v == null || v === "" ? null : String(v));
function normalizarPlano(o: any): PlanoExtraido | null {
  if (!o || typeof o !== "object") return null;
  const nome = txt(o.nome);
  if (!nome) return null;
  return {
    nome,
    categoria: txt(o.categoria),
    preco: num(o.preco),
    preco_nao_fidelizado: num(o.preco_nao_fidelizado),
    preco_gross_migra: num(o.preco_gross_migra),
    preco_portabilidade: num(o.preco_portabilidade),
    preco_por_pessoa: num(o.preco_por_pessoa),
    gb: txt(o.gb),
    bonus: txt(o.bonus),
    beneficios: txt(o.beneficios),
    foco_oferta: txt(o.foco_oferta),
    movimentacao: txt(o.movimentacao),
    observacao: txt(o.observacao),
  };
}

export const extrairPlanosPdf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ pdfBase64: z.string().min(10), paginas: z.string() }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("Serviço de IA não configurado.");
    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PROMPT + `\n(Páginas ${data.paginas} do PDF.)` },
              { type: "image_url", image_url: { url: `data:application/pdf;base64,${data.pdfBase64}` } },
            ],
          },
        ],
      }),
    });
    if (resp.status === 429) return { planos: [] as PlanoExtraido[], erro: "Muitas requisições à IA, tente novamente em instantes." };
    if (resp.status === 402) return { planos: [] as PlanoExtraido[], erro: "Créditos de IA esgotados no workspace." };
    if (!resp.ok) {
      const t = await resp.text();
      console.error("IA falhou", resp.status, t);
      return { planos: [] as PlanoExtraido[], erro: `A IA não conseguiu ler as páginas ${data.paginas}.` };
    }
    const j = await resp.json();
    const conteudo: string = j.choices?.[0]?.message?.content ?? "{}";
    try {
      const bruto = JSON.parse(conteudo.replace(/^```json\s*|```$/g, ""));
      const lista = Array.isArray(bruto) ? bruto : Array.isArray(bruto.planos) ? bruto.planos : [];
      const planos = lista.map(normalizarPlano).filter((p: PlanoExtraido | null): p is PlanoExtraido => p !== null);
      return { planos, erro: null };
    } catch {
      return { planos: [] as PlanoExtraido[], erro: `Resposta inválida da IA nas páginas ${data.paginas}.` };
    }
  });

export const salvarPlanosSP = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ arquivo: z.string(), planos: z.array(planoSchema), acrescentar: z.boolean().optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    // Modo "acrescentar" (cadastro manual): mantém os planos ativos e soma os novos.
    let planosFinais = data.planos;
    if (data.acrescentar) {
      const { data: ativos } = await sb
        .from("plans")
        .select("nome, categoria, preco, preco_nao_fidelizado, preco_gross_migra, preco_portabilidade, preco_por_pessoa, gb, bonus, beneficios, foco_oferta, movimentacao")
        .eq("status", "ATIVO");
      const nomesNovos = new Set(data.planos.map((p) => p.nome.trim().toUpperCase()));
      const mantidos = (ativos ?? [])
        .filter((p) => !nomesNovos.has(p.nome.trim().toUpperCase()))
        .map((p) => ({ ...p, beneficios: p.beneficios ?? null, observacao: null }));
      planosFinais = [...mantidos, ...data.planos];
    }
    const { data: versao, error } = await sb
      .from("offer_map_versions")
      .insert({ arquivo: data.arquivo, planos: planosFinais, criado_por: context.userId, ativa: true })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await sb.from("offer_map_versions").update({ ativa: false }).neq("id", versao.id);
    // planos anteriores de SP vindos do mapa ficam inativos
    await sb.from("plans").update({ status: "INATIVO" }).eq("uf", "SP").not("offer_map_version_id", "is", null);
    const hoje = new Date().toISOString().slice(0, 10);
    const linhas = planosFinais.map((p) => ({
      nome: p.nome,
      categoria: p.categoria ?? null,
      preco: p.preco ?? null,
      preco_nao_fidelizado: p.preco_nao_fidelizado ?? null,
      preco_gross_migra: p.preco_gross_migra ?? null,
      preco_portabilidade: p.preco_portabilidade ?? null,
      preco_por_pessoa: p.preco_por_pessoa ?? null,
      gb: p.gb ?? null,
      bonus: p.bonus ?? null,
      beneficios: [p.beneficios, p.observacao].filter(Boolean).join(" · ") || null,
      foco_oferta: p.foco_oferta ?? null,
      movimentacao: p.movimentacao ?? null,
      fidelizacao: p.preco != null ? "FIDELIZADO" : null,
      uf: "SP",
      regiao: "SP INTERIOR",
      status: "ATIVO",
      vigencia_inicio: hoje,
      versao: data.arquivo,
      offer_map_version_id: versao.id,
    }));
    if (linhas.length) {
      const { error: e2 } = await sb.from("plans").insert(linhas);
      if (e2) throw new Error("Erro ao gravar planos: " + e2.message);
    }
    return { total: linhas.length };
  });

export const reativarMapa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    await sb.from("plans").update({ status: "INATIVO" }).eq("uf", "SP").not("offer_map_version_id", "is", null);
    await sb.from("plans").update({ status: "ATIVO" }).eq("offer_map_version_id", data.id);
    await sb.from("offer_map_versions").update({ ativa: false }).neq("id", data.id);
    await sb.from("offer_map_versions").update({ ativa: true }).eq("id", data.id);
    return { ok: true };
  });

export const desativarTabelaPrecos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    await sb.from("price_table_versions").update({ ativa: false }).eq("ativa", true);
    await sb.from("devices").update({ ativo: false }).not("price_version_id", "is", null);
    await sb.from("accessories").update({ ativo: false }).not("codigo", "is", null);
    await sb.from("audit_logs").insert({ user_id: context.userId, tabela: "price_table_versions", campo: "desativacao", valor_novo: "tabela desativada" });
    return { ok: true };
  });

export const desativarMapa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    await sb.from("offer_map_versions").update({ ativa: false }).eq("ativa", true);
    await sb.from("plans").update({ status: "INATIVO" }).not("offer_map_version_id", "is", null);
    await sb.from("audit_logs").insert({ user_id: context.userId, tabela: "offer_map_versions", campo: "desativacao", valor_novo: "mapa desativado" });
    return { ok: true };
  });
