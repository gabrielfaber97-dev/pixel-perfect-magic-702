/** Helpers para achar o preço de um aparelho na coluna do plano escolhido (tabela ativa). */
export function normalizar(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

export type PrecosPlanos = Record<string, number>;

/** Encontra a coluna da tabela que corresponde ao nome do plano. */
export function colunaDoPlano(precos: PrecosPlanos | null | undefined, planoNome: string | null | undefined) {
  if (!precos || !planoNome) return null;
  const alvo = normalizar(planoNome);
  const colunas = Object.keys(precos);
  const exata = colunas.find((c) => normalizar(c) === alvo);
  if (exata) return exata;
  // melhor prefixo mais longo
  const candidatas = colunas
    .filter((c) => {
      const n = normalizar(c);
      return alvo.startsWith(n) || n.startsWith(alvo);
    })
    .sort((a, b) => normalizar(b).length - normalizar(a).length);
  return candidatas[0] ?? null;
}

export function precoParaPlano(precos: PrecosPlanos | null | undefined, planoNome: string | null | undefined) {
  const c = colunaDoPlano(precos, planoNome);
  return c && precos ? { coluna: c, preco: Number(precos[c]) } : null;
}
