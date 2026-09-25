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

/** Aparelhos COM Pitzi: vale quando o vendedor bateu TODAS as metas (inclusive Pitzi). */
export const APARELHOS_COM_PITZI: RegraPilar = { nome: "Aparelhos (com Pitzi)", taxa: 0.006, taxaMeta: 0.012, elegivel: 0.85 };

/** true quando todos os pilares com regra de comissão estão com meta batida (>= 100%). */
export function todasBatidas(itens: { slug: string; meta: number | null; realizado: number | null }[]) {
  const v = itens.filter((x) => REGRAS[x.slug] && x.realizado != null);
  return v.length > 0 && v.some((x) => x.slug === "seguros") && v.every((x) => x.meta != null && x.meta > 0 && (x.realizado as number) / x.meta >= 1);
}

export function comissaoPilar(slug: string, meta: number | null, realizado: number | null, comPitzi = false): LinhaComissao | null {
  const r = slug === "aparelhos" && comPitzi ? APARELHOS_COM_PITZI : REGRAS[slug];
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
 * Retorna o total liberado (0 se bloqueado), o total projetado e o motivo do bloqueio.
 */
export function comissaoTotal(
  itens: { slug: string; meta: number | null; realizado: number | null }[],
): { total: number; totalProj: number; liberado: boolean; pilarAbaixo: string | null } {
  const cp = todasBatidas(itens);
  const linhas = itens.map((x) => comissaoPilar(x.slug, x.meta, x.realizado, cp)).filter((x): x is LinhaComissao => x != null);
  // pilarAbaixo = primeiro pilar com mínimo de elegibilidade que está abaixo de 85%
  const pilarAbaixo = linhas.find((l) => {
    const min = REGRAS[l.slug]?.elegivel;
    return min != null && l.atingimento != null && l.atingimento < min;
  });
  const liberado = !pilarAbaixo;
  const total = liberado ? linhas.reduce((s, x) => s + x.valor, 0) : 0;
  const totalProj = linhas.reduce((s, x) => s + x.valor, 0); // valor que teria se liberado
  return { total, totalProj, liberado, pilarAbaixo: pilarAbaixo?.nome ?? null };
}
