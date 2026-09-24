import { toCents } from "./money";

export type ConfigParcelamento = {
  parcelas_padrao: number;
  protecao_12x: number;
  protecao_21x: number;
  max_padrao: number;
  max_protecao_12: number;
  max_protecao_21: number;
};

export const CONFIG_PARCELAMENTO_FALLBACK: ConfigParcelamento = {
  parcelas_padrao: 10,
  protecao_12x: 499,
  protecao_21x: 799,
  max_padrao: 10,
  max_protecao_12: 12,
  max_protecao_21: 21,
};

export type OpcaoParcelamento = {
  parcelas: number;
  rotulo: string;
  precoAparelhoCents: number;
  protecaoCents: number;
  totalCents: number;
  parcelaCents: number;
  diferencaCents: number;
  protecaoIncluida: boolean;
};

/**
 * Regras (valores vêm sempre das configurações do banco):
 * 10x sem juros  -> total = preço do aparelho
 * 12x c/ proteção -> total = preço + protecao_12x
 * 21x c/ proteção -> total = preço + protecao_21x
 */
export function calcularOpcoes(
  precoAparelho: number | null | undefined,
  cfg: ConfigParcelamento,
): OpcaoParcelamento[] {
  const base = toCents(precoAparelho ?? 0);
  if (!base) return [];

  const montar = (parcelas: number, protecao: number, rotulo: string): OpcaoParcelamento => {
    const protecaoCents = toCents(protecao);
    const totalCents = base + protecaoCents;
    return {
      parcelas,
      rotulo,
      precoAparelhoCents: base,
      protecaoCents,
      totalCents,
      parcelaCents: Math.round(totalCents / parcelas),
      diferencaCents: protecaoCents,
      protecaoIncluida: protecaoCents > 0,
    };
  };

  return [
    montar(cfg.max_padrao, 0, `${cfg.max_padrao}x sem juros`),
    montar(cfg.max_protecao_12, cfg.protecao_12x, `${cfg.max_protecao_12}x + proteção de tela`),
    montar(cfg.max_protecao_21, cfg.protecao_21x, `${cfg.max_protecao_21}x + proteção de tela`),
  ];
}

export function textoExplicacao(cfg: ConfigParcelamento): string {
  return (
    `Em até ${cfg.max_padrao}x, o aparelho fica pelo preço normal, sem acréscimo. ` +
    `Na opção de ${cfg.max_protecao_12}x, entra a Proteção de Tela de R$ ${cfg.protecao_12x.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} no valor total. ` +
    `Na opção de ${cfg.max_protecao_21}x, entra a Proteção de Tela de R$ ${cfg.protecao_21x.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} no valor total. ` +
    `Compare o valor total e o valor das parcelas com o cliente para que ele escolha a condição mais adequada.`
  );
}
