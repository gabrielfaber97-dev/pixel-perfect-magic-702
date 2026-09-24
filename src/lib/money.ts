/** Cálculo monetário em centavos para evitar erros de ponto flutuante. */

export function toCents(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(String(value).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function brl(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function brlFromCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return brl(fromCents(cents));
}

export const SEM_INFORMACAO = "INFORMAÇÃO NÃO ENCONTRADA NA TABELA COMERCIAL ATIVA.";
