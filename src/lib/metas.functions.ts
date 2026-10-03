import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { calcular, chave, diasPonderados, tipoLoja } from "./metas";

type Ctx = { supabase: any; userId: string };
async function exigirAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("is_admin", { _user_id: ctx.userId });
  if (!data) throw new Error("Apenas administradores podem importar o Quadro de Gestão.");
}

const n = z.number().nullable();
const importSchema = z.object({
  arquivo: z.string(),
  reference_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  substituir: z.boolean(),
  erros: z.array(z.string()),
  lojas: z.array(
    z.object({
      filial_nome: z.string(),
      ating_medio_loja: n.optional(),
      dias_mes: n,
      dias_realizados: n,
      dias_restantes: n,
      linhas: z.array(z.object({ consultor_nome: z.string().nullable(), pilar: z.string(), meta: n, realizado: n, tendencia: n, ating_medio: n.optional(), ranking: n.optional(), ranking_total: n.optional(), ranking_pilar: n.optional(), ranking_pilar_total: n.optional() })),
    }),
  ),
});

export function casarLoja(ch: string, stores: { id: string; nome: string; codigo: string | null }[]) {
  const exata = stores.find((s) => chave(s.nome) === ch || chave(s.codigo) === ch);
  if (exata) return exata.id;
  // casamento por palavras: todas as palavras do nome mais curto precisam estar no outro
  // (ex.: "LIMEIRA SHOPPING" casa com "SHOPPING PATIO LIMEIRA", mas NUNCA com "LIMEIRA CENTRO")
  const tok = (s: string) => chave(s).split(" ").filter((w) => w.length > 1);
  const alvo = tok(ch);
  if (alvo.length) {
    const parcial = stores.filter((s) => {
      const k = tok(s.nome);
      if (!k.length) return false;
      const [menor, maior] = k.length <= alvo.length ? [k, alvo] : [alvo, k];
      return menor.every((w) => maior.includes(w));
    });
    if (parcial.length === 1) return parcial[0]!.id;
  }
  return null;
}

/** Dias do mês exatamente como no Quadro de Gestão (D. Mês / D. Real. / D. Rest.); só calcula se a planilha não trouxer. */
function diasDaPlanilha(loja: { filial_nome: string; dias_mes: number | null; dias_realizados: number | null; dias_restantes: number | null }, ref: string) {
  if (loja.dias_mes != null && loja.dias_realizados != null && loja.dias_restantes != null)
    return { dias_mes: loja.dias_mes, dias_realizados: loja.dias_realizados, dias_restantes: loja.dias_restantes };
  return diasPonderados(ref, tipoLoja(loja.filial_nome));
}

function nomeBonito(n: string) {
  return n.trim().toLowerCase().replace(/\s+/g, " ").replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E) /g, (m) => m.toLowerCase());
}

/** Cria automaticamente o login do consultor (sem PIN) na loja, com o nome da planilha. */
async function criarLoginAuto(perfis: { id: string; nome: string; store_id: string | null }[], storeId: string, nomePlanilha: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { emailSintetico } = await import("./lojas.server");
  const nome = nomeBonito(nomePlanilha);
  const email = emailSintetico();
  const { data: u, error } = await supabaseAdmin.auth.admin.createUser({
    email, email_confirm: true, password: crypto.randomUUID() + crypto.randomUUID(), user_metadata: { nome },
  });
  if (error || !u?.user) return null;
  const id = u.user.id;
  await supabaseAdmin.from("profiles").upsert({ id, nome, email, store_id: storeId });
  perfis.push({ id, nome, store_id: storeId });
  return id;
}

/** Liga snapshots sem consultor da loja aos logins existentes (pelo nome, inclusive só primeiro nome). */
export async function religarLoja(storeId: string) {
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const [{ data: perfis }, { data: soltos }] = await Promise.all([
    sb.from("profiles").select("id, nome, store_id").eq("store_id", storeId),
    sb.from("performance_snapshots").select("filial_chave, consultor_chave, consultor_nome").eq("store_id", storeId).is("consultant_id", null).neq("consultor_chave", ""),
  ]);
  const vistos = new Set<string>();
  let ligados = 0;
  for (const r of soltos ?? []) {
    const k = `${r.filial_chave}|${r.consultor_chave}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    const id = casarConsultor(r.consultor_chave, perfis ?? [], storeId);
    if (!id) continue;
    await sb.from("performance_links").upsert(
      { tipo: "consultor", filial_chave: r.filial_chave, consultor_chave: r.consultor_chave, consultor_nome: r.consultor_nome, user_id: id, ignorado: false },
      { onConflict: "tipo,filial_chave,consultor_chave" },
    );
    await sb.from("performance_snapshots").update({ consultant_id: id }).eq("filial_chave", r.filial_chave).eq("consultor_chave", r.consultor_chave).is("consultant_id", null);
    ligados++;
  }
  return ligados;
}

export function casarConsultor(ch: string, perfis: { id: string; nome: string; store_id: string | null }[], storeId: string | null) {
  const escopo = perfis.filter((p) => !storeId || !p.store_id || p.store_id === storeId);
  const exata = escopo.filter((p) => chave(p.nome) === ch);
  if (exata.length === 1) return exata[0]!.id;
  const palavras = (s: string) => chave(s).split(" ").filter((w) => w.length > 1);
  const alvo = palavras(ch);
  // segurança: nome de uma palavra só casa se for o único com esse primeiro nome na loja
  const semAmbiguidade = (p: { id: string; nome: string }) => {
    const w = palavras(p.nome);
    if (w.length > 1) return true;
    const primeiro = w[0];
    return !escopo.some((o) => o.id !== p.id && palavras(o.nome)[0] === primeiro);
  };
  // um nome contém o outro (ex.: "Naomi" cadastrado vs "NAOMI ISABEL MANOLESCU DA SILVA" na planilha)
  const sub = escopo.filter((p) => {
    const w = palavras(p.nome);
    if (!w.length || !alvo.length) return false;
    return w.every((x) => alvo.includes(x)) || alvo.every((x) => w.includes(x));
  });
  if (sub.length === 1 && semAmbiguidade(sub[0]!)) return sub[0]!.id;
  // primeiro + último nome iguais
  const pontas = (w: string[]) => (w.length ? `${w[0]}|${w[w.length - 1]}` : "");
  const alvoPontas = pontas(alvo);
  if (alvo.length >= 2) {
    const pm = escopo.filter((p) => {
      const w = palavras(p.nome);
      return w.length >= 2 && pontas(w) === alvoPontas;
    });
    if (pm.length === 1) return pm[0]!.id;
  }
  // primeiro nome único dentro da loja
  const primeiro = alvo[0];
  if (primeiro) {
    const pm = escopo.filter((p) => palavras(p.nome)[0] === primeiro);
    if (pm.length === 1) return pm[0]!.id;
  }
  return null;
}

export const importarQuadroGestao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => importSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: ehAdm } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    let minhaLoja: string | null = null;
    if (!ehAdm) {
      const { data: gest } = await context.supabase.rpc("is_gestao", { _user_id: context.userId });
      if (!gest) throw new Error("Apenas gerentes e administradores podem importar metas.");
      const { data: ml } = await context.supabase.rpc("my_store_id", { _user_id: context.userId });
      if (!ml) throw new Error("Seu login não está vinculado a uma loja.");
      minhaLoja = ml as string;
    }
    if (minhaLoja) return importarDaLoja(data, context.userId, minhaLoja);
    const sb = context.supabase;
    const { data: existente } = await sb.from("performance_imports").select("id").eq("reference_date", data.reference_date).limit(1);
    if (existente?.length && !data.substituir) return { existe: true as const };
    if (existente?.length) {
      await sb.from("performance_snapshots").delete().eq("reference_date", data.reference_date);
      await sb.from("performance_imports").delete().eq("reference_date", data.reference_date);
    }
    const [{ data: stores }, { data: perfis }, { data: links }] = await Promise.all([
      sb.from("stores").select("id, nome, codigo"),
      sb.from("profiles").select("id, nome, store_id"),
      sb.from("performance_links").select("*"),
    ]);
    const linkMap = new Map<string, any>((links ?? []).map((l: any) => [`${l.tipo}|${l.filial_chave}|${l.consultor_chave}`, l]));
    const novosLinks: any[] = [];
    const consultoresSet = new Set<string>();
    const rows: any[] = [];
    for (const loja of data.lojas) {
      const fch = chave(loja.filial_nome);
      const lk = linkMap.get(`loja|${fch}|`);
      const storeId: string | null = lk?.store_id ?? casarLoja(fch, stores ?? []);
      if (!storeId && !lk) novosLinks.push({ tipo: "loja", filial_chave: fch, consultor_chave: "", filial_nome: loja.filial_nome });
      for (const l of loja.linhas) {
        const cch = l.consultor_nome ? chave(l.consultor_nome) : "";
        let consultantId: string | null = null;
        if (cch) {
          const cl = linkMap.get(`consultor|${fch}|${cch}`);
          if (cl?.ignorado) continue;
          const lista = (perfis ?? []) as { id: string; nome: string; store_id: string | null }[];
          consultantId = cl?.user_id ?? casarConsultor(cch, lista, storeId);
          if (!consultantId && !cl?.user_id && storeId && l.consultor_nome) consultantId = await criarLoginAuto(lista, storeId, l.consultor_nome);
          consultoresSet.add(`${fch}|${cch}`);
          if (consultantId && !cl?.user_id) {
            // grava o vínculo automático e corrige importações anteriores
            await sb.from("performance_links").upsert(
              { tipo: "consultor", filial_chave: fch, consultor_chave: cch, filial_nome: loja.filial_nome, consultor_nome: l.consultor_nome, user_id: consultantId },
              { onConflict: "tipo,filial_chave,consultor_chave" },
            );
            await sb.from("performance_snapshots").update({ consultant_id: consultantId }).eq("filial_chave", fch).eq("consultor_chave", cch).is("consultant_id", null);
          }
          if (!consultantId && !cl?.user_id && !novosLinks.some((x) => x.filial_chave === fch && x.consultor_chave === cch))
            novosLinks.push({ tipo: "consultor", filial_chave: fch, consultor_chave: cch, filial_nome: loja.filial_nome, consultor_nome: l.consultor_nome });
        }
        const dp = diasDaPlanilha(loja, data.reference_date);
        const c = calcular(l.meta, l.realizado, dp.dias_mes, dp.dias_realizados, dp.dias_restantes, l.tendencia);
        rows.push({
          reference_date: data.reference_date,
          filial_nome: loja.filial_nome,
          filial_chave: fch,
          store_id: storeId,
          consultor_nome: l.consultor_nome,
          consultor_chave: cch,
          consultant_id: consultantId,
          pillar_slug: l.pilar,
          meta: l.meta,
          realizado: l.realizado,
          tendencia_planilha: l.tendencia,
          ating_medio_planilha: l.consultor_nome ? (l.ating_medio ?? null) : (loja.ating_medio_loja ?? l.ating_medio ?? null),
          ranking_geral: l.ranking ?? null,
          ranking_total: l.ranking_total ?? null, ranking_pilar: l.ranking_pilar ?? null, ranking_pilar_total: l.ranking_pilar_total ?? null,
          dias_mes: dp.dias_mes,
          dias_realizados: dp.dias_realizados,
          dias_restantes: dp.dias_restantes,
          falta: c.falta,
          atingimento: c.atingimento,
          necessidade_diaria: c.necessidade,
          media_diaria: c.media,
          projecao: c.projecao,
          projecao_pct: c.projecaoPct,
        });
      }
    }
    const pendentesTotal = (links ?? []).filter((l: any) => !l.ignorado && !l.user_id && !l.store_id).length + novosLinks.length;
    const { data: imp, error: e1 } = await sb
      .from("performance_imports")
      .insert({
        arquivo: data.arquivo,
        reference_date: data.reference_date,
        uploaded_by: context.userId,
        status: data.erros.length ? "concluida_com_avisos" : "concluida",
        lojas: data.lojas.length,
        consultores: consultoresSet.size,
        registros: rows.length,
        pendencias: pendentesTotal,
        erros: data.erros,
      })
      .select("id")
      .single();
    if (e1) throw new Error(e1.message);
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from("performance_snapshots").upsert(
        rows.slice(i, i + 500).map((r) => ({ ...r, import_id: imp.id })),
        { onConflict: "reference_date,filial_chave,consultor_chave,pillar_slug" },
      );
      if (error) throw new Error(error.message);
    }
    if (novosLinks.length) await sb.from("performance_links").upsert(novosLinks, { onConflict: "tipo,filial_chave,consultor_chave", ignoreDuplicates: true });
    return { existe: false as const, lojas: data.lojas.length, consultores: consultoresSet.size, registros: rows.length, pendencias: pendentesTotal, erros: data.erros.length };
  });

async function importarDaLoja(data: z.infer<typeof importSchema>, userId: string, lojaId: string) {
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const [{ data: stores }, { data: perfis }, { data: links }] = await Promise.all([
    sb.from("stores").select("id, nome, codigo"),
    sb.from("profiles").select("id, nome, store_id").eq("store_id", lojaId),
    sb.from("performance_links").select("*"),
  ]);
  const linkMap = new Map<string, any>((links ?? []).map((l: any) => [`${l.tipo}|${l.filial_chave}|${l.consultor_chave}`, l]));
  let lojas = data.lojas.filter((l) => {
    const fch = chave(l.filial_nome);
    return (linkMap.get(`loja|${fch}|`)?.store_id ?? casarLoja(fch, stores ?? [])) === lojaId;
  });
  if (!lojas.length && data.lojas.length === 1) lojas = data.lojas;
  if (!lojas.length) throw new Error("A planilha não tem dados da sua loja.");
  const { data: existente } = await sb.from("performance_snapshots").select("id").eq("reference_date", data.reference_date).eq("store_id", lojaId).limit(1);
  if (existente?.length && !data.substituir) return { existe: true as const };
  if (existente?.length) await sb.from("performance_snapshots").delete().eq("reference_date", data.reference_date).eq("store_id", lojaId);
  const consultoresSet = new Set<string>();
  const rows: any[] = [];
  for (const loja of lojas) {
    const fch = chave(loja.filial_nome);
    for (const l of loja.linhas) {
      const cch = l.consultor_nome ? chave(l.consultor_nome) : "";
      let consultantId: string | null = null;
      if (cch) {
        const cl = linkMap.get(`consultor|${fch}|${cch}`);
        if (cl?.ignorado) continue;
        const lista = (perfis ?? []) as { id: string; nome: string; store_id: string | null }[];
        consultantId = cl?.user_id ?? casarConsultor(cch, lista, lojaId);
        if (!consultantId && !cl?.user_id && l.consultor_nome) consultantId = await criarLoginAuto(lista, lojaId, l.consultor_nome);
        consultoresSet.add(cch);
        if (consultantId && !cl?.user_id) {
          await sb.from("performance_links").upsert(
            { tipo: "consultor", filial_chave: fch, consultor_chave: cch, filial_nome: loja.filial_nome, consultor_nome: l.consultor_nome, user_id: consultantId },
            { onConflict: "tipo,filial_chave,consultor_chave" },
          );
          await sb.from("performance_snapshots").update({ consultant_id: consultantId }).eq("filial_chave", fch).eq("consultor_chave", cch).is("consultant_id", null);
        }
      }
      const dp = diasDaPlanilha(loja, data.reference_date);
      const c = calcular(l.meta, l.realizado, dp.dias_mes, dp.dias_realizados, dp.dias_restantes, l.tendencia);
      rows.push({
        reference_date: data.reference_date, filial_nome: loja.filial_nome, filial_chave: fch, store_id: lojaId,
        consultor_nome: l.consultor_nome, consultor_chave: cch, consultant_id: consultantId, pillar_slug: l.pilar,
        meta: l.meta, realizado: l.realizado, tendencia_planilha: l.tendencia, ating_medio_planilha: l.consultor_nome ? (l.ating_medio ?? null) : (loja.ating_medio_loja ?? l.ating_medio ?? null), ranking_geral: l.ranking ?? null, ranking_total: l.ranking_total ?? null, ranking_pilar: l.ranking_pilar ?? null, ranking_pilar_total: l.ranking_pilar_total ?? null, dias_mes: dp.dias_mes,
        dias_realizados: dp.dias_realizados, dias_restantes: dp.dias_restantes, falta: c.falta,
        atingimento: c.atingimento, necessidade_diaria: c.necessidade, media_diaria: c.media, projecao: c.projecao, projecao_pct: c.projecaoPct,
      });
    }
  }
  const { data: imp, error: e1 } = await sb.from("performance_imports").insert({
    arquivo: data.arquivo, reference_date: data.reference_date, uploaded_by: userId,
    status: "concluida", lojas: lojas.length, consultores: consultoresSet.size, registros: rows.length, pendencias: 0, erros: [],
  }).select("id").single();
  if (e1) throw new Error(e1.message);
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await sb.from("performance_snapshots").upsert(rows.slice(i, i + 500).map((r) => ({ ...r, import_id: imp.id })), { onConflict: "reference_date,filial_chave,consultor_chave,pillar_slug" });
    if (error) throw new Error(error.message);
  }
  await religarLoja(lojaId);
  return { existe: false as const, lojas: lojas.length, consultores: consultoresSet.size, registros: rows.length, pendencias: 0, erros: 0 };
}

export const resolverPendencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), user_id: z.string().uuid().nullable(), store_id: z.string().uuid().nullable(), ignorar: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const sb = context.supabase;
    const { data: l, error } = await sb
      .from("performance_links")
      .update({ user_id: data.user_id, store_id: data.store_id, ignorado: data.ignorar })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    if (l.tipo === "loja") {
      await sb.from("performance_snapshots").update({ store_id: data.store_id }).eq("filial_chave", l.filial_chave);
    } else if (data.ignorar) {
      await sb.from("performance_snapshots").delete().eq("filial_chave", l.filial_chave).eq("consultor_chave", l.consultor_chave);
    } else {
      await sb.from("performance_snapshots").update({ consultant_id: data.user_id }).eq("filial_chave", l.filial_chave).eq("consultor_chave", l.consultor_chave);
    }
    return { ok: true };
  });
