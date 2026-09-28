// Tabela de comissão (Rocha Telecom / TIM) — vendedores e gerentes.
// taxa = % sobre o realizado; taxaMeta = % quando a meta do pilar é batida.
// elegivel = atingimento mínimo do pilar para receber comissão dele (null = sem mínimo).
export type RegraPilar = { nome: string; taxa: number; taxaMeta: number; elegivel: number | null };

export const REGRAS: Record<string, RegraPilar> = {
  aparelhos: { nome: "Aparelhos (sem Pitzi)", taxa: 0.004, taxaMeta: 0.008, elegivel: 0.85 },
  acessorios: { nome: "Acessórios", taxa: 0.025, taxaMeta: 0.05, elegivel: 0.85 },
  seguros: { nome: "Pitzi", taxa: 0.025, taxaMeta: 0.05, elegivel: 0.85 },
  servicos: { nome: "Receita contratada (Pós e Controle)", taxa: 0.04, taxaMeta: 0.08, elegivel: 0.85 },
  upgrade: { nome: "Upgrade", taxa: 0.04, taxaMeta: 0.08, elegivel: null },
};

/** Tabela de comissão dos GERENTES. */
export const REGRAS_GERENTE: Record<string, RegraPilar> = {
  aparelhos: { nome: "Aparelhos (sem Pitzi)", taxa: 0.0015, taxaMeta: 0.003, elegivel: 0.85 },
  acessorios: { nome: "Acessórios", taxa: 0.0125, taxaMeta: 0.025, elegivel: 0.85 },
  seguros: { nome: "Pitzi", taxa: 0.0125, taxaMeta: 0.025, elegivel: 0.85 },
  servicos: { nome: "Receita contratada (Pós e Controle)", taxa: 0.02, taxaMeta: 0.04, elegivel: 0.85 },
  upgrade: { nome: "Upgrade (Delta)", taxa: 0.02, taxaMeta: 0.04, elegivel: null },
};

/** Aparelhos COM Pitzi: vale quando bateu TODAS as metas (inclusive Pitzi). */
export const APARELHOS_COM_PITZI: RegraPilar = { nome: "Aparelhos (com Pitzi)", taxa: 0.006, taxaMeta: 0.012, elegivel: 0.85 };
export const APARELHOS_COM_PITZI_GERENTE: RegraPilar = { nome: "Aparelhos (com Pitzi)", taxa: 0.0025, taxaMeta: 0.005, elegivel: 0.85 };

export type Tabela = "vendedor" | "gerente";

function regras(tab: Tabela) {
  return tab === "gerente" ? REGRAS_GERENTE : REGRAS;
}

/** Bônus CAJU do vendedor, pela média dele (quando a loja bate 100%). */
export function bonusCaju(mediaVendedor: number | null) {
  if (mediaVendedor == null) return 0;
  if (mediaVendedor >= 1.2) return 700;
  if (mediaVendedor >= 1) return 500;
  if (mediaVendedor >= 0.85) return 200;
  return 0;
}

/** Bônus CAJU do gerente, pelo atingimento médio da loja. */
export function bonusCajuGerente(mediaLoja: number | null) {
  if (mediaLoja == null) return 0;
  if (mediaLoja >= 1.15) return 1000;
  if (mediaLoja >= 1) return 750;
  if (mediaLoja >= 0.95) return 250;
  return 0;
}

export type LinhaComissao = { slug: string; nome: string; realizado: number; atingimento: number | null; elegivel: boolean; taxa: number; valor: number; faltaLiberar: number | null; batida: boolean };

/** true quando todos os pilares com regra de comissão estão com meta batida (>= 100%). */
export function todasBatidas(itens: { slug: string; meta: number | null; realizado: number | null }[], tab: Tabela = "vendedor") {
  const R = regras(tab);
  const v = itens.filter((x) => R[x.slug] && x.realizado != null);
  return v.length > 0 && v.some((x) => x.slug === "seguros") && v.every((x) => x.meta != null && x.meta > 0 && (x.realizado as number) / x.meta >= 1);
}

export function comissaoPilar(slug: string, meta: number | null, realizado: number | null, comPitzi = false, tab: Tabela = "vendedor"): LinhaComissao | null {
  const comP = tab === "gerente" ? APARELHOS_COM_PITZI_GERENTE : APARELHOS_COM_PITZI;
  const r = slug === "aparelhos" && comPitzi ? comP : regras(tab)[slug];
  if (!r || realizado == null) return null;
  const at = meta && meta > 0 ? realizado / meta : null;
  const batida = at != null && at >= 1;
  const elegivel = r.elegivel == null || (at != null && at >= r.elegivel);
  const taxa = batida ? r.taxaMeta : r.taxa;
  const faltaLiberar = !elegivel && meta ? Math.max(0, meta * r.elegivel! - realizado) : null;
  return { slug, nome: r.nome, realizado, atingimento: at, elegivel, taxa, valor: elegivel ? realizado * taxa : 0, faltaLiberar, batida };
}

/**
 * A comissão só é liberada quando TODOS os pilares com mínimo de elegibilidade
 * estão em 85% ou mais. Se qualquer pilar ficar abaixo de 85%, nada é liberado.
 */
export function comissaoTotal(
  itens: { slug: string; meta: number | null; realizado: number | null }[],
  tab: Tabela = "vendedor",
): { total: number; totalProj: number; liberado: boolean; pilarAbaixo: string | null } {
  const R = regras(tab);
  const cp = todasBatidas(itens, tab);
  const linhas = itens.map((x) => comissaoPilar(x.slug, x.meta, x.realizado, cp, tab)).filter((x): x is LinhaComissao => x != null);
  const pilarAbaixo = linhas.find((l) => {
    const min = R[l.slug]?.elegivel;
    return min != null && l.atingimento != null && l.atingimento < min;
  });
  const liberado = !pilarAbaixo;
  const total = liberado ? linhas.reduce((s, x) => s + x.valor, 0) : 0;
  const totalProj = linhas.reduce((s, x) => s + x.valor, 0);
  return { total, totalProj, liberado, pilarAbaixo: pilarAbaixo?.nome ?? null };
}
