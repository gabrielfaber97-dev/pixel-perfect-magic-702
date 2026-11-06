import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowLeft, Bell, Loader2, Target, Trophy, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ehAdmin, useSessao } from "@/lib/dados";
import { brl } from "@/lib/money";
import { calcular, corProjecao, corStatus, dificuldade, type Cor, type Indicador, type Pilar } from "@/lib/metas";
import { GestaoMetas, usePilares } from "@/components/GestaoMetas";
import { cn } from "@/lib/utils";
import { bonusCaju, bonusCajuGerente, comissaoPilar, comissaoTotal, todasBatidas } from "@/lib/comissao";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/performance")({
  validateSearch: z.object({ loja: z.string().optional(), consultor: z.string().optional(), mes: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Performance comercial | Rocha Sales" },
      { name: "description", content: "Metas, realizado, quanto falta e quanto vender por dia em cada pilar." },
      { property: "og:title", content: "Performance comercial | Rocha Sales" },
      { property: "og:description", content: "Painel de metas do consultor e da loja, atualizado pelo Quadro de Gestão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Performance,
});

type Snap = {
  reference_date: string;
  filial_nome: string;
  filial_chave: string;
  consultor_nome: string | null;
  consultor_chave: string;
  pillar_slug: string;
  meta: number | null;
  realizado: number | null;
  tendencia_planilha: number | null;
  dias_mes: number | null;
  dias_realizados: number | null;
  dias_restantes: number | null;
  ating_medio_planilha?: number | null;
  ranking_geral?: number | null;
  ranking_total?: number | null;
  ranking_pilar?: number | null;
  ranking_pilar_total?: number | null;
};

const pct = (v: number | null | undefined, d = 1) => (v == null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d })}%`);
const dataBR = (s: string) => new Date(s + "T12:00:00").toLocaleDateString("pt-BR");
const COR: Record<Cor, string> = {
  verde: "bg-success text-success-foreground",
  amarelo: "bg-warning text-warning-foreground",
  vermelho: "bg-destructive text-destructive-foreground",
  neutro: "bg-muted text-muted-foreground",
};
const BARRA: Record<Cor, string> = { verde: "bg-success", amarelo: "bg-warning", vermelho: "bg-destructive", neutro: "bg-muted-foreground" };
const BOLA: Record<Cor, string> = { verde: "🟢", amarelo: "🟡", vermelho: "🔴", neutro: "⚪" };

function ind(s: Snap | undefined): Indicador {
  return calcular(s?.meta != null ? Number(s.meta) : null, s?.realizado != null ? Number(s.realizado) : null, num(s?.dias_mes), num(s?.dias_realizados), num(s?.dias_restantes), num(s?.tendencia_planilha));
}
const num = (v: unknown) => (v == null ? null : Number(v));
const fmtDia = (v: unknown) => (v == null ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

function mesAtual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function Performance() {
  const { data: sessao } = useSessao();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/performance" });
  const pilares = usePilares();
  const admin = ehAdmin(sessao?.papeis);
  const gerente = admin || Boolean(sessao?.papeis.includes("gerente"));
  const minhaLoja = gerente ? (sessao?.loja ?? null) : null;
  const verTodas = admin && !minhaLoja;
  const [upload, setUpload] = useState(false);

  const lojas = useQuery({
    enabled: verTodas,
    queryKey: ["perf_lojas"],
    queryFn: async () => {
      const { data } = await supabase.from("performance_snapshots").select("filial_chave, filial_nome").eq("consultor_chave", "").order("reference_date", { ascending: false }).limit(2000);
      const m = new Map<string, string>();
      for (const r of data ?? []) if (!m.has(r.filial_chave)) m.set(r.filial_chave, r.filial_nome);
      return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
    },
  });
  const lojaSel = verTodas ? (search.loja ?? lojas.data?.[0]?.[0]) : undefined;
  const mes = search.mes ?? null;

  const dados = useQuery({
    enabled: Boolean(sessao) && (!verTodas || Boolean(lojaSel)),
    queryKey: ["perf", sessao?.userId, lojaSel, gerente, mes],
    queryFn: async () => {
      // The backend returns at most 1000 rows per request, so read in pages.
      const PAGINA = 1000;
      const todas: Snap[] = [];
      for (let de = 0; de < 50000; de += PAGINA) {
        let q = supabase
          .from("performance_snapshots")
          .select("id, reference_date, filial_nome, filial_chave, consultor_nome, consultor_chave, pillar_slug, meta, realizado, tendencia_planilha, dias_mes, dias_realizados, dias_restantes, ating_medio_planilha, ranking_geral, ranking_total, ranking_pilar, ranking_pilar_total")
          .order("reference_date", { ascending: true })
          .order("id", { ascending: true })
          .range(de, de + PAGINA - 1);
        if (minhaLoja) q = q.eq("store_id", minhaLoja.id);
        else if (verTodas) q = q.eq("filial_chave", lojaSel!);
        else q = q.eq("consultant_id", sessao!.userId);
        if (mes) q = q.gte("reference_date", `${mes}-01`).lte("reference_date", `${mes}-31`);
        const { data, error } = await q;
        if (error) throw error;
        todas.push(...((data ?? []) as unknown as Snap[]));
        if (!data || data.length < PAGINA) break;
      }
      return todas;
    },
  });

  const rows = dados.data ?? [];
  const datas = [...new Set(rows.map((r) => r.reference_date))].sort();
  const mesDefault = datas.length ? datas[datas.length - 1]!.slice(0, 7) : mesAtual();
  const doMes = rows.filter((r) => r.reference_date.startsWith(mes ?? mesDefault));
  const meses = [...new Set(rows.map((r) => r.reference_date.slice(0, 7)))].sort().reverse();
  const verLoja = gerente && !search.consultor;
  const consultorChave = gerente ? (search.consultor ?? "") : (doMes.find((r) => r.consultor_chave)?.consultor_chave ?? "");
  const alvo = doMes.filter((r) => r.consultor_chave === (verLoja ? "" : consultorChave));
  const datasAlvo = [...new Set(alvo.map((r) => r.reference_date))].sort();
  const datasMes = datasAlvo.length ? datasAlvo : [...new Set(doMes.map((r) => r.reference_date))].sort();
  const ultima = datasMes[datasMes.length - 1];
  const anterior = datasMes[datasMes.length - 2];
  const pls = pilares.data ?? [];

  if (!sessao || dados.isLoading || pilares.isLoading || (verTodas && lojas.isLoading))
    return <p className="flex items-center gap-2 p-6 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Carregando performance…</p>;

  const cabecalho = alvo.find((r) => r.reference_date === ultima);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-primary">{verLoja ? "Performance da loja" : "Minha performance"}</p>
          <h1 className="text-2xl font-bold">{verLoja ? (cabecalho?.filial_nome ?? sessao.loja?.nome ?? "Loja") : (cabecalho?.consultor_nome ?? sessao.nome)}</h1>
          {!verLoja && cabecalho && <p className="text-sm text-muted-foreground">{cabecalho.filial_nome}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {minhaLoja && (
            <Button variant={upload ? "secondary" : "default"} onClick={() => setUpload((v) => !v)}><Upload className="size-4" /> {upload ? "Fechar envio" : "Subir planilha de metas"}</Button>
          )}
          {verTodas && (
            <select className="h-10 rounded-md border bg-background px-2 text-sm" value={lojaSel ?? ""} onChange={(e) => navigate({ search: { loja: e.target.value, mes: search.mes } })}>
              {(lojas.data ?? []).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          )}
          {meses.length > 1 && (
            <select className="h-10 rounded-md border bg-background px-2 text-sm" value={mes ?? mesDefault} onChange={(e) => navigate({ search: { ...search, mes: e.target.value } })}>
              {meses.map((m) => <option key={m} value={m}>{m.split("-").reverse().join("/")}</option>)}
            </select>
          )}
          {gerente && search.consultor && (
            <Button variant="outline" onClick={() => navigate({ search: { loja: search.loja, mes: search.mes } })}><ArrowLeft className="size-4" /> Voltar para a loja</Button>
          )}
        </div>
      </div>

      {minhaLoja && upload && <GestaoMetas daLoja />}

      {!ultima || !alvo.length ? (
        <div className="card-grande p-8 text-center text-muted-foreground">
          <Target className="mx-auto mb-2 size-8" />
          <p className="font-semibold">Sem dados de metas ainda.</p>
          <p className="text-sm">{gerente ? "Toque em Subir planilha de metas para enviar o Quadro de Gestão da sua loja." : "Seus números aparecem depois que o Quadro de Gestão for importado e seu nome estiver vinculado ao seu login."}</p>
        </div>
      ) : (
        <Painel rows={alvo} ultima={ultima} anterior={anterior} pilares={pls} loja={verLoja} equipe={verLoja ? doMes.filter((r) => r.reference_date === ultima && r.consultor_chave) : []} abrir={(c) => navigate({ search: { ...search, consultor: c } })} />
      )}

      {verLoja && ultima && (
        <Equipe
          rows={doMes.filter((r) => r.reference_date === ultima && r.consultor_chave)}
          pilares={pls}
          abrir={(c) => navigate({ search: { ...search, consultor: c } })}
          lojaRows={alvo.filter((r) => r.reference_date === ultima)}
        />
      )}
    </div>
  );
}

function Comissao({ itens, media, tabela = "vendedor" }: { itens: { p: Pilar; i: Indicador }[]; media: number | null; tabela?: "vendedor" | "gerente" }) {
  const g = tabela === "gerente";
  const cpReal = todasBatidas(itens.map((x) => ({ slug: x.p.slug, meta: x.i.meta, realizado: x.i.realizado })), tabela);
  const cpProj = todasBatidas(itens.map((x) => ({ slug: x.p.slug, meta: x.i.meta, realizado: x.i.projecao })), tabela);
  const linhas = itens.map((x) => ({ l: comissaoPilar(x.p.slug, x.i.meta, x.i.realizado, cpReal, tabela), proj: comissaoPilar(x.p.slug, x.i.meta, x.i.projecao, cpProj, tabela) })).filter((x) => x.l);
  if (!linhas.length) return null;
  const calc = comissaoTotal(itens.map((x) => ({ slug: x.p.slug, meta: x.i.meta, realizado: x.i.realizado })), tabela);
  const calcProj = comissaoTotal(itens.map((x) => ({ slug: x.p.slug, meta: x.i.meta, realizado: x.i.projecao })), tabela);
  const total = calc.total;
  const totalProj = calcProj.liberado ? calcProj.total : calc.total;
  const caju = g ? bonusCajuGerente(media) : bonusCaju(media);
  // Quanto falta para 85% (começar a comissionar) e para 100% (dobrar a taxa), por pilar e no total.
  const faltas = new Map(
    itens.map((x) => {
      const meta = x.i.meta;
      const rea = x.i.realizado;
      return [
        x.p.slug,
        {
          falta85: meta != null && rea != null ? Math.max(0, meta * 0.85 - rea) : null,
          falta100: meta != null && rea != null ? Math.max(0, meta - rea) : null,
        },
      ];
    }),
  );
  const somaFalta100 = [...faltas.values()].reduce((s, f) => s + (f.falta100 ?? 0), 0);
  const bloqueio = linhas.find((x) => x.l!.nome === calc.pilarAbaixo);
  const faltaBloqueio = bloqueio ? faltas.get(bloqueio.l!.slug)?.falta85 ?? null : null;
  const todosBatidos = somaFalta100 === 0;
  return (
    <section className="card-grande overflow-hidden">
      <div className={cn("p-4 text-primary-foreground", calc.liberado ? "bg-primary" : "bg-muted-foreground")}>
        <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{g ? "Comissão do gerente até agora" : "Minha comissão até agora"}</p>
        <p className="text-3xl font-bold">{calc.liberado ? brl(total) : "Bloqueada"}</p>
        {calc.liberado ? (
          <div className="mt-1 space-y-0.5 text-sm opacity-90">
            <p>Se continuar nesse ritmo, fecha o mês com <b>{brl(totalProj)}</b>.</p>
            <p>
              {todosBatidos
                ? <>Todas as metas batidas — comissão já no valor <b>dobrado</b> ✓</>
                : <>Falta <b>{brl(somaFalta100)}</b> para bater 100% das metas e <b>dobrar</b> a comissão.</>}
            </p>
          </div>
        ) : (
          <div className="mt-1 space-y-0.5 text-sm opacity-90">
            <p>Falta <b>{brl(faltaBloqueio ?? 0)}</b> em <b>{calc.pilarAbaixo}</b> para chegar aos 85% e <b>começar a comissionar</b>.</p>
            <p>A comissão só é liberada quando <b>todos os pilares</b> atingem 85% da meta.</p>
          </div>
        )}
      </div>
      <ul className="divide-y text-sm">
        {linhas.map(({ l }) => {
          const f = faltas.get(l!.slug);
          return (
            <li key={l!.slug} className="p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{l!.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {l!.elegivel
                      ? `${(l!.taxa * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% de ${brl(l!.realizado)}${l!.batida ? " · meta batida, comissão dobrada" : ""}`
                      : `Abaixo de 85% da meta — faltam ${brl(l!.faltaLiberar ?? 0)}`}
                  </p>
                </div>
                <span className={cn("whitespace-nowrap font-bold", (!l!.elegivel || !calc.liberado) && "text-muted-foreground")}>{brl(calc.liberado ? l!.valor : 0)}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {f?.falta85 ? (
                  <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning-foreground">
                    Faltam {brl(f.falta85)} para os 85% (começar a comissionar)
                  </span>
                ) : (
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">85% ✓ comissionando</span>
                )}
                {f?.falta100 ? (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                    Faltam {brl(f.falta100)} para 100% (dobrar a taxa)
                  </span>
                ) : (
                  <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">100% ✓ taxa dobrada</span>
                )}
              </div>
            </li>
          );
        })}
        <li className="flex items-center justify-between gap-3 bg-secondary p-3">
          <div>
            <p className="font-medium">{g ? "Bônus CAJU pelo atingimento médio da loja" : "Bônus CAJU (se a loja bater 100% de atingimento médio)"}</p>
            <p className="text-xs text-muted-foreground">
              {g ? "95–99%: R$ 250 · 100–114%: R$ 750 · acima de 115%: R$ 1.000" : "85–99%: R$ 200 · 100–119%: R$ 500 · acima de 120%: R$ 700"}
            </p>
          </div>
          <span className="whitespace-nowrap font-bold">{brl(calc.liberado ? caju : 0)}</span>
        </li>
      </ul>
      <p className="p-3 text-xs text-muted-foreground">Valores estimados pela tabela de comissão, já com DSR. A comissão só é liberada quando todos os pilares estão em 85% ou mais; a taxa dobra quando a meta de cada pilar bate 100%. Portabilidade, DACC e Meu TIM não entram porque não estão na planilha.</p>
    </section>
  );
}

// Atingimento médio sempre exatamente como na planilha (Ranking CVs / Ranking PDV). Sem valor na planilha, mostra "—".
function mediaConsultor(rows: Snap[], _pilares: Pilar[]) {
  const pl = rows.find((r) => r.ating_medio_planilha != null)?.ating_medio_planilha;
  return pl != null ? Number(pl) : null;
}
function rankingDe(rows: Snap[]) {
  const r = rows.find((x) => x.ranking_geral != null);
  return r ? { pos: Number(r.ranking_geral), total: r.ranking_total != null ? Number(r.ranking_total) : null } : null;
}

function Painel({ rows, ultima, anterior, pilares, loja, equipe = [], abrir }: { rows: Snap[]; ultima: string; anterior?: string | undefined; pilares: Pilar[]; loja: boolean; equipe?: Snap[]; abrir?: (c: string) => void }) {
  const hoje = rows.filter((r) => r.reference_date === ultima);
  const ontem = anterior ? rows.filter((r) => r.reference_date === anterior) : [];
  const base = hoje[0];
  if (!base) {
    return <p className="card-grande p-4 text-sm text-muted-foreground">Sem dados de metas para esta data ainda. Suba a planilha de metas mais recente.</p>;
  }
  const itens = pilares
    .map((p) => ({ p, s: hoje.find((r) => r.pillar_slug === p.slug), i: ind(hoje.find((r) => r.pillar_slug === p.slug)), o: ontem.find((r) => r.pillar_slug === p.slug) }))
    .filter((x) => x.s);
  const comMeta = itens.filter((x) => x.i.atingimento != null);
  const media = mediaConsultor(hoje, pilares);
  const meuRank = !loja ? rankingDe(hoje) : null;
  const porConsultor = [...new Map(equipe.map((r) => [r.consultor_chave, r.consultor_nome ?? r.consultor_chave])).entries()]
    .map(([k, nome]) => {
      const rs = equipe.filter((r) => r.consultor_chave === k);
      return { k, nome, media: mediaConsultor(rs, pilares), rank: rankingDe(rs) };
    })
    .sort((a, b) => (b.media ?? -1) - (a.media ?? -1));
  const corMedia = (m: number | null): Cor => (m == null ? "neutro" : m >= 1 ? "verde" : ritmo != null && m >= ritmo ? "amarelo" : "vermelho");
  const batidos = comMeta.filter((x) => x.i.batida).length;
  const mediaOntem = ontem.length ? mediaConsultor(ontem, pilares) : null;
  const ritmo = itens[0]?.i.ritmo ?? null;
  const foco = [...itens].sort((a, b) => dificuldade(b.i) - dificuldade(a.i));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Mini t="Última atualização" v={dataBR(ultima)} />
        <Mini t="Dias realizados" v={`${fmtDia(base.dias_realizados)} de ${fmtDia(base.dias_mes)}`} />
        <Mini t="Dias restantes" v={fmtDia(base.dias_restantes)} />
        <Mini t="Ritmo esperado" v={pct(ritmo, 0)} />
      </div>

      <div className={cn("grid gap-2", meuRank ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3")}>
        <Destaque t={loja ? "Atingimento médio da loja" : "Meta média atingida"} v={pct(media, 0)} cor={corMedia(media)} />
        {meuRank && <Destaque t="Ranking geral" v={`${meuRank.pos}º${meuRank.total ? ` de ${meuRank.total}` : ""}`} cor="neutro" />}
        <Destaque t="Pilares batidos" v={`${batidos} de ${comMeta.length}`} cor={batidos === comMeta.length && batidos > 0 ? "verde" : "neutro"} />
        <Destaque t="Pilares pendentes" v={String(comMeta.length - batidos)} cor={comMeta.length - batidos ? "vermelho" : "verde"} />
      </div>

      <Comissao itens={itens} media={media} tabela={loja ? "gerente" : "vendedor"} />

      {loja && porConsultor.length > 0 && (
        <section className="card-grande p-4">
          <p className="mb-3 flex items-center gap-2 font-bold"><Trophy className="size-4 text-primary" /> Meta média atingida por consultor</p>
          <ul className="space-y-1.5 text-sm">
            {porConsultor.map((x) => (
              <li key={x.k} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border p-2 hover:bg-secondary" onClick={() => abrir?.(x.k)}>
                <span className="font-medium">{x.nome.split(" ").slice(0, 2).join(" ")}</span>
                <span className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{x.rank ? `Ranking geral: ${x.rank.pos}º${x.rank.total ? ` de ${x.rank.total}` : ""}` : "Sem ranking"}</span>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", COR[corMedia(x.media)])}>{pct(x.media, 0)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card-grande overflow-hidden">
        <div className="bg-primary p-4 text-primary-foreground">
          <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{loja ? "O que a loja precisa fazer por dia" : "Para bater minhas metas"}</p>
        </div>
        <div className="grid divide-y sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          {itens.map(({ p, i }) => (
            <div key={p.slug} className="p-4">
              <p className="text-xs font-semibold uppercase text-muted-foreground">{p.nome}</p>
              <p className={cn("text-xl font-bold", i.batida ? "text-success" : "")}>
                {i.meta == null ? "Sem meta" : i.batida ? "META ATINGIDA ✓" : i.necessidade == null ? "Período encerrado" : `${brl(i.necessidade)} / dia`}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card-grande p-4">
          <p className="mb-3 flex items-center gap-2 font-bold"><Target className="size-4 text-primary" /> Foco de hoje</p>
          <ol className="space-y-2">
            {foco.map(({ p, i }, k) => {
              const c = corStatus(i);
              return (
                <li key={p.slug} className="flex items-center justify-between rounded-xl border p-2.5 text-sm">
                  <span className="font-medium">{k + 1}. {BOLA[c]} {p.nome}</span>
                  <span className="text-muted-foreground">{i.meta == null ? "Sem meta" : i.batida ? "Meta atingida" : i.necessidade == null ? "Encerrado" : `${brl(i.necessidade)}/dia`}</span>
                </li>
              );
            })}
          </ol>
        </section>
        <section className="card-grande p-4">
          <p className="mb-3 font-bold">Evolução desde a última atualização</p>
          {!anterior ? (
            <p className="text-sm text-muted-foreground">Ainda não há atualização anterior neste mês para comparar.</p>
          ) : (
            <>
              <ul className="space-y-1.5 text-sm">
                {itens.map(({ p, s, o }) => {
                  const d = Number(s?.realizado ?? 0) - Number(o?.realizado ?? 0);
                  return (
                    <li key={p.slug} className="flex justify-between">
                      <span>{p.nome}</span>
                      <span className={cn("font-semibold", d > 0 ? "text-success" : d < 0 ? "text-destructive" : "text-muted-foreground")}>{d >= 0 ? "+ " : "− "}{brl(Math.abs(d))}</span>
                    </li>
                  );
                })}
              </ul>
              {media != null && mediaOntem != null && (
                <p className="mt-3 rounded-lg bg-secondary p-2 text-sm">
                  {loja ? "A loja" : "Você"} {media >= mediaOntem ? "avançou" : "recuou"} {Math.abs((media - mediaOntem) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} pontos percentuais na meta desde {dataBR(anterior)}.
                </p>
              )}
            </>
          )}
        </section>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {itens.map(({ p, s, i }) => <CardPilar key={p.slug} p={p} s={s!} i={i} loja={loja} />)}
      </div>

      <Evolucao rows={rows} pilares={pilares} />
    </div>
  );
}

function Mini({ t, v }: { t: string; v: string }) {
  return (
    <div className="card-grande p-3">
      <p className="text-[11px] text-muted-foreground">{t}</p>
      <p className="font-bold">{v}</p>
    </div>
  );
}
function Destaque({ t, v, cor }: { t: string; v: string; cor: Cor }) {
  return (
    <div className="card-grande p-3 text-center">
      <p className="text-[11px] font-semibold uppercase text-muted-foreground">{t}</p>
      <p className={cn("mt-1 inline-block rounded-full px-3 py-0.5 text-xl font-bold", COR[cor])}>{v}</p>
    </div>
  );
}

function CardPilar({ p, s, i, loja }: { p: Pilar; s: Snap; i: Indicador; loja: boolean }) {
  const c = corStatus(i);
  const cp = corProjecao(i);
  const w = Math.min(100, (i.atingimento ?? 0) * 100);
  return (
    <section className="card-grande space-y-3 p-4">
      <div className="flex items-center justify-between">
        <p className="font-bold uppercase">{p.nome}</p>
        <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", COR[c])}>
          {i.atingimento == null ? "SEM META" : i.batida ? "META ✓" : i.ritmo != null && i.atingimento >= i.ritmo ? "NO RITMO" : "ATRASADO"}
        </span>
      </div>
      <div>
        <div className="flex justify-between text-sm"><span>Atingimento</span><span className="font-bold">{pct(i.atingimento)}</span></div>
        <div className="relative mt-1 h-3 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full transition-all", BARRA[c])} style={{ width: `${w}%` }} />
          {i.ritmo != null && <div className="absolute inset-y-0 w-0.5 bg-foreground/60" style={{ left: `${i.ritmo * 100}%` }} title="Ritmo esperado" />}
        </div>
        {i.ritmo != null && i.atingimento != null && !i.batida && (
          <p className="mt-1 text-[11px] text-muted-foreground">{i.atingimento >= i.ritmo ? "Acima" : "Abaixo"} do ritmo da meta (esperado {pct(i.ritmo, 0)})</p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">{loja ? "Meta loja" : "Meta"}</dt><dd className="text-right font-medium">{brl(i.meta)}</dd>
        <dt className="text-muted-foreground">Realizado</dt><dd className="text-right font-medium">{i.realizado == null ? "Sem dado" : brl(i.realizado)}</dd>
        <dt className="text-muted-foreground">{i.superada ? "Meta superada em" : "Falta"}</dt><dd className={cn("text-right font-medium", i.superada ? "text-success" : "")}>{brl(i.superada ?? i.falta)}</dd>
        <dt className="text-muted-foreground">Dias restantes</dt><dd className="text-right font-medium">{fmtDia(s.dias_restantes)}</dd>
        <dt className="text-muted-foreground">Precisa por dia</dt>
        <dd className="text-right font-bold">{i.batida ? "Meta atingida ✓" : i.necessidade == null ? (i.meta == null ? "—" : "Período encerrado") : brl(i.necessidade)}</dd>
        <dt className="text-muted-foreground">Tendência (planilha)</dt><dd className="text-right font-medium">{pct(s.tendencia_planilha != null ? Number(s.tendencia_planilha) : null)}</dd>
      </dl>
      <div className="rounded-xl bg-secondary p-2.5 text-xs">
        <p className="font-semibold">Se continuar assim {BOLA[cp]}</p>
        {i.projecao == null ? (
          <p className="text-muted-foreground">Sem dados suficientes para projetar.</p>
        ) : (
          <p>
            Projeção de fechar {p.nome} em <b>{brl(i.projecao)}</b> ({pct(i.projecaoPct, 0)} da meta) —{" "}
            {cp === "verde" ? "deve superar a meta" : cp === "amarelo" ? "próximo da meta" : "ritmo atual abaixo da meta"}.
          </p>
        )}
      </div>
    </section>
  );
}

function Evolucao({ rows, pilares }: { rows: Snap[]; pilares: Pilar[] }) {
  const [pil, setPil] = useState<string>("todos");
  const serie = useMemo(() => {
    const datas = [...new Set(rows.map((r) => r.reference_date))].sort();
    return datas.map((d) => {
      const dia = rows.filter((r) => r.reference_date === d && (pil === "todos" || r.pillar_slug === pil));
      if (pil === "todos") {
        const at = mediaConsultor(dia, pilares);
        const rt = ind(dia[0]).ritmo;
        return { dia: d.slice(8, 10) + "/" + d.slice(5, 7), valor: at != null ? +(at * 100).toFixed(1) : null, esperado: rt != null ? +(rt * 100).toFixed(1) : null };
      }
      const r = dia[0];
      const i = ind(r);
      return { dia: d.slice(8, 10) + "/" + d.slice(5, 7), valor: i.realizado, esperado: i.meta != null && i.ritmo != null ? +(i.meta * i.ritmo).toFixed(2) : null };
    });
  }, [rows, pil]);
  return (
    <section className="card-grande space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">Evolução no mês</p>
        <div className="flex flex-wrap gap-1">
          {[{ slug: "todos", nome: "Todos" }, ...pilares].map((p) => (
            <button key={p.slug} onClick={() => setPil(p.slug)} className={cn("rounded-full border px-3 py-1 text-xs", pil === p.slug ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>{p.nome}</button>
          ))}
        </div>
      </div>
      {serie.length < 2 && <p className="text-xs text-muted-foreground">O gráfico ganha forma a cada nova importação diária.</p>}
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={serie}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
            <XAxis dataKey="dia" fontSize={11} />
            <YAxis fontSize={11} tickFormatter={(v) => (pil === "todos" ? `${v}%` : Number(v).toLocaleString("pt-BR", { notation: "compact" }))} />
            <Tooltip formatter={(v: number) => (pil === "todos" ? `${v}%` : brl(v))} />
            <Legend />
            <Line type="monotone" dataKey="valor" name={pil === "todos" ? "Atingimento médio" : "Realizado acumulado"} stroke="var(--primary)" strokeWidth={3} dot />
            <Line type="monotone" dataKey="esperado" name="Meta esperada até o dia" stroke="var(--muted-foreground)" strokeDasharray="5 5" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Equipe({ rows, lojaRows, pilares, abrir }: { rows: Snap[]; lojaRows: Snap[]; pilares: Pilar[]; abrir: (c: string) => void }) {
  const [rank, setRank] = useState("media");
  const pessoas = [...new Map(rows.map((r) => [r.consultor_chave, r.consultor_nome ?? r.consultor_chave])).entries()].map(([k, nome]) => {
    const por = Object.fromEntries(pilares.map((p) => [p.slug, ind(rows.find((r) => r.consultor_chave === k && r.pillar_slug === p.slug))]));
    const rs = rows.filter((r) => r.consultor_chave === k);
    const rp = Object.fromEntries(pilares.map((p) => { const r = rs.find((x) => x.pillar_slug === p.slug && x.ranking_pilar != null); return [p.slug, r ? { pos: Number(r.ranking_pilar), total: r.ranking_pilar_total != null ? Number(r.ranking_pilar_total) : null } : null]; }));
    return { k, nome, por, media: mediaConsultor(rs, pilares), rank: rankingDe(rs), rp };
  });
  const alertas: { cor: Cor; t: string }[] = [];
  for (const p of pilares) {
    const li = ind(lojaRows.find((r) => r.pillar_slug === p.slug));
    const atras = pessoas.filter((x) => corStatus(x.por[p.slug]!) === "vermelho").length;
    if (atras) alertas.push({ cor: "vermelho", t: `${atras} consultor${atras > 1 ? "es estão" : " está"} abaixo do ritmo em ${p.nome}.` });
    if (li.batida) alertas.push({ cor: "verde", t: `Meta de ${p.nome} da loja já atingida.` });
    else if (li.necessidade) alertas.push({ cor: "amarelo", t: `A loja precisa fazer ${brl(li.necessidade)}/dia em ${p.nome}.` });
    for (const x of pessoas) if (x.por[p.slug]?.batida) alertas.push({ cor: "verde", t: `${x.nome} atingiu 100% da meta de ${p.nome}.` });
  }
  const ordenados = [...pessoas].sort((a, b) => (rank === "media" ? (b.media ?? -1) - (a.media ?? -1) : (b.por[rank]?.atingimento ?? -1) - (a.por[rank]?.atingimento ?? -1)));
  const nomeCurto = (n: string) => n.split(" ").slice(0, 2).join(" ");

  return (
    <div className="space-y-5">
      <section className="card-grande overflow-x-auto p-4">
        <p className="mb-3 font-bold">Resumo da equipe (% da meta)</p>
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Consultor</th>{pilares.map((p) => <th key={p.slug} className="p-2 text-center">{p.nome}</th>)}<th className="p-2 text-center">Média</th><th className="p-2 text-center">Ranking geral</th></tr></thead>
          <tbody>
            {pessoas.map((x) => (
              <tr key={x.k} className="cursor-pointer border-t hover:bg-secondary" onClick={() => abrir(x.k)}>
                <td className="p-2 font-medium text-primary underline-offset-2 hover:underline">{nomeCurto(x.nome)}</td>
                {pilares.map((p) => <td key={p.slug} className="p-2 text-center"><Badge i={x.por[p.slug]!} /></td>)}
                <td className="p-2 text-center font-bold">{pct(x.media, 0)}</td>
                <td className="p-2 text-center">{x.rank ? `${x.rank.pos}º` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card-grande overflow-x-auto p-4">
        <p className="mb-3 font-bold">O que cada consultor precisa fazer por dia</p>
        <table className="w-full min-w-[560px] text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-2">Consultor</th>{pilares.map((p) => <th key={p.slug} className="p-2 text-right">{p.nome}/dia</th>)}</tr></thead>
          <tbody>
            {pessoas.map((x) => (
              <tr key={x.k} className="border-t">
                <td className="p-2 font-medium">{nomeCurto(x.nome)}</td>
                {pilares.map((p) => {
                  const i = x.por[p.slug]!;
                  return <td key={p.slug} className={cn("p-2 text-right", i.batida && "font-semibold text-success")}>{i.meta == null ? "—" : i.batida ? "Meta ✓" : i.necessidade == null ? "Encerrado" : brl(i.necessidade)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card-grande p-4">
          <p className="mb-3 flex items-center gap-2 font-bold"><Bell className="size-4 text-primary" /> Alertas da loja</p>
          <ul className="max-h-80 space-y-1.5 overflow-auto text-sm">
            {alertas.sort((a, b) => ["vermelho", "amarelo", "verde", "neutro"].indexOf(a.cor) - ["vermelho", "amarelo", "verde", "neutro"].indexOf(b.cor)).map((a, k) => (
              <li key={k}>{BOLA[a.cor]} {a.t}</li>
            ))}
          </ul>
        </section>
        <section className="card-grande p-4">
          <p className="mb-3 flex items-center gap-2 font-bold"><Trophy className="size-4 text-primary" /> Destaques da loja</p>
          <div className="mb-3 flex flex-wrap gap-1">
            {[{ slug: "media", nome: "Atingimento médio" }, ...pilares].map((p) => (
              <button key={p.slug} onClick={() => setRank(p.slug)} className={cn("rounded-full border px-3 py-1 text-xs", rank === p.slug ? "border-primary bg-primary text-primary-foreground" : "bg-background")}>{p.nome}</button>
            ))}
          </div>
          <ol className="space-y-1.5 text-sm">
            {ordenados.map((x, k) => (
              <li key={x.k} className="flex justify-between rounded-lg border p-2">
                <span>{k + 1}º {nomeCurto(x.nome)}</span>
                <span className="flex items-center gap-2">
                  {(() => { const r = rank === "media" ? x.rank : x.rp[rank]; return r ? <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{r.pos}º{r.total ? ` de ${r.total}` : ""} na rede</span> : <span className="text-xs text-muted-foreground">Sem ranking</span>; })()}
                  <span className="font-bold">{pct(rank === "media" ? x.media : x.por[rank]?.atingimento, 0)}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function Badge({ i }: { i: Indicador }) {
  if (i.atingimento == null) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", COR[corStatus(i)])}>{pct(i.atingimento, 0)}</span>;
}
