// Tabela de comissão de vendedores (Rocha Telecom / TIM).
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

/** Bônus CAJU quando a loja atinge 100% de atingimento médio. */
export function bonusCaju(mediaVendedor: number | null) {
  if (mediaVendedor == null) return 0;
  if (mediaVendedor >= 1.2) return 700;
  if (mediaVendedor >= 1) return 500;
  if (mediaVendedor >= 0.85) return 200;
  return 0;
}

export type LinhaComissao = { slug: string; nome: string; realizado: number; atingimento: number | null; elegivel: boolean; taxa: number; valor: number; faltaLiberar: number | null; batida: boolean };

export function comissaoPilar(slug: string, meta: number | null, realizado: number | null): LinhaComissao | null {
  const r = REGRAS[slug];
  if (!r || realizado == null) return null;
  const at = meta && meta > 0 ? realizado / meta : null;
  const batida = at != null && at >= 1;
  const elegivel = r.elegivel == null || (at != null && at >= r.elegivel);
  const taxa = batida ? r.taxaMeta : r.taxa;
  const faltaLiberar = !elegivel && meta ? Math.max(0, meta * r.elegivel! - realizado) : null;
  return { slug, nome: r.nome, realizado, atingimento: at, elegivel, taxa, valor: elegivel ? realizado * taxa : 0, faltaLiberar, batida };
}
