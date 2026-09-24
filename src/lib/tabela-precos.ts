import * as XLSX from "xlsx";

export type LinhaAparelho = {
  codigo: string;
  categoria_mkt: string | null;
  descricao: string;
  descricao_sap: string | null;
  marca: string;
  modelo: string;
  memoria: string | null;
  cor: string | null;
  preco_pre: number | null;
  preco_base: number | null;
  precos_planos: Record<string, number>;
  precos_trade_in: Record<string, number>;
  data_fim_oferta: string | null;
  tecnologia: string | null;
  seguro_completo: number | null;
  seguro_roubo_furto: number | null;
  seguro_quebra: number | null;
};

export type LinhaAcessorio = {
  codigo: string;
  categoria: string | null;
  nome: string;
  preco: number | null;
  precos_planos: Record<string, number>;
  data_fim_oferta: string | null;
};

export type TabelaLida = {
  dataInicio: string | null;
  aparelhos: LinhaAparelho[];
  acessorios: LinhaAcessorio[];
  referencia: Record<string, string[][]>;
};

type Celula = string | number | Date | null | undefined;

function num(v: Celula): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  const s = String(v).replace(/R\$|\s/g, "").replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && s !== "" ? Math.round(n * 100) / 100 : null;
}
function txt(v: Celula): string | null {
  if (v == null) return null;
  if (v instanceof Date) return v.toLocaleDateString("pt-BR");
  const s = String(v).trim();
  return s ? s : null;
}
function limpar(h: Celula) {
  return String(h ?? "").replace(/\s+/g, " ").trim();
}

function linhas(ws: XLSX.WorkSheet | undefined): Celula[][] {
  if (!ws) return [];
  return XLSX.utils.sheet_to_json<Celula[]>(ws, { header: 1, raw: true, defval: null });
}

function acharCabecalho(rows: Celula[][]) {
  return rows.findIndex((r) => r.some((c) => limpar(c).toUpperCase() === "CÓDIGO"));
}

function dataInicio(rows: Celula[][]): string | null {
  for (const r of rows.slice(0, 15)) {
    const i = r.findIndex((c) => limpar(c).toUpperCase().startsWith("DATA IN"));
    if (i >= 0) {
      const v = r[i + 1];
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      if (typeof v === "number") {
        const d = XLSX.SSF.parse_date_code(v);
        return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
      }
      return txt(v);
    }
  }
  return null;
}

type Mapa = {
  cab: string[];
  iCod: number;
  iCat: number;
  iDesc: number;
  iSap: number;
  iPre: number;
  iBase: number;
  planos: { i: number; nome: string }[];
  iFim: number;
  iTec: number;
  iSegC: number;
  iSegR: number;
  iSegQ: number;
};

function mapear(cabRow: Celula[]): Mapa {
  const cab = cabRow.map(limpar);
  const up = cab.map((c) => c.toUpperCase());
  const idx = (f: (s: string) => boolean) => up.findIndex(f);
  const iBase = idx((s) => s.startsWith("PREÇO BASE"));
  const iFim = idx((s) => s.startsWith("DATA FIM"));
  const planos: { i: number; nome: string }[] = [];
  for (let i = iBase + 1; i < (iFim > 0 ? iFim : cab.length); i++) if (cab[i]) planos.push({ i, nome: cab[i]! });
  return {
    cab,
    iCod: idx((s) => s === "CÓDIGO"),
    iCat: idx((s) => s.startsWith("CATEGORIA")),
    iDesc: idx((s) => s.startsWith("DESCRIÇÃO COMERCIAL")),
    iSap: idx((s) => s.startsWith("DESCRIÇÃO SAP")),
    iPre: idx((s) => s === "PRÉ" || s === "BOOST TRADE IN"),
    iBase,
    planos,
    iFim,
    iTec: idx((s) => s === "TECNOLOGIA"),
    iSegC: idx((s) => s.startsWith("SEGURO COMPLETO")),
    iSegR: idx((s) => s.startsWith("ROUBO")),
    iSegQ: idx((s) => s.startsWith("QUEBRA")),
  };
}

function precos(r: Celula[], m: Mapa) {
  const out: Record<string, number> = {};
  for (const p of m.planos) {
    const v = num(r[p.i]);
    if (v != null && v > 0) out[p.nome] = v;
  }
  return out;
}

const pegar = (r: Celula[], i: number) => (i >= 0 ? r[i] : null);

function lerAparelhos(rows: Celula[][]) {
  const h = acharCabecalho(rows);
  if (h < 0) return { m: null, itens: [] as { r: Celula[] }[] };
  const m = mapear(rows[h]!);
  const itens = rows.slice(h + 1).filter((r) => txt(pegar(r, m.iCod)) && txt(pegar(r, m.iDesc))).map((r) => ({ r }));
  return { m, itens };
}

function separar(desc: string, sap: string | null) {
  const partes = desc.split(/\s+/);
  const marca = partes[0] ?? "";
  const modelo = partes.slice(1).join(" ");
  const memoria = desc.match(/\b\d+\s?(GB|TB)\b/i)?.[0]?.replace(/\s/g, "").toUpperCase() ?? null;
  const cor = sap && sap.includes("-") ? sap.split("-").slice(1).join("-").replace(/\bNAC\b.*/i, "").trim() || null : null;
  return { marca, modelo, memoria, cor };
}

export async function lerTabelaPrecos(arquivo: File): Promise<TabelaLida> {
  const wb = XLSX.read(await arquivo.arrayBuffer(), { cellDates: true });
  const nomes = wb.SheetNames;
  const achar = (f: (n: string) => boolean) => nomes.find((n) => f(n.toUpperCase().trim()));
  const abaRev = achar((n) => n === "REV") ?? nomes[0] ?? "";
  const abaAces = achar((n) => n.startsWith("ACESS"));
  const abaTrade = achar((n) => n.startsWith("TRADE"));

  const rowsRev = linhas(wb.Sheets[abaRev]);
  const { m, itens } = lerAparelhos(rowsRev);
  if (!m) throw new Error("Não encontrei a linha de cabeçalho (coluna CÓDIGO) na aba de aparelhos.");

  const trade = new Map<string, Record<string, number>>();
  if (abaTrade) {
    const t = lerAparelhos(linhas(wb.Sheets[abaTrade]));
    if (t.m) for (const { r } of t.itens) trade.set(String(pegar(r, t.m.iCod)).trim(), precos(r, t.m));
  }

  const aparelhos: LinhaAparelho[] = [];
  const vistos = new Set<string>();
  for (const { r } of itens) {
    const codigo = String(pegar(r, m.iCod)).trim();
    if (vistos.has(codigo)) continue;
    vistos.add(codigo);
    const descricao = txt(pegar(r, m.iDesc))!;
    const sap = txt(pegar(r, m.iSap));
    aparelhos.push({
      codigo,
      categoria_mkt: txt(pegar(r, m.iCat)),
      descricao,
      descricao_sap: sap,
      ...separar(descricao, sap),
      preco_pre: num(pegar(r, m.iPre)),
      preco_base: num(pegar(r, m.iBase)),
      precos_planos: precos(r, m),
      precos_trade_in: trade.get(codigo) ?? {},
      data_fim_oferta: txt(pegar(r, m.iFim)),
      tecnologia: txt(pegar(r, m.iTec)),
      seguro_completo: num(pegar(r, m.iSegC)),
      seguro_roubo_furto: num(pegar(r, m.iSegR)),
      seguro_quebra: num(pegar(r, m.iSegQ)),
    });
  }

  const acessorios: LinhaAcessorio[] = [];
  if (abaAces) {
    const a = lerAparelhos(linhas(wb.Sheets[abaAces]));
    if (a.m) {
      const vistosA = new Set<string>();
      for (const { r } of a.itens) {
        const codigo = String(pegar(r, a.m.iCod)).trim();
        if (vistosA.has(codigo)) continue;
        vistosA.add(codigo);
        acessorios.push({
          codigo,
          categoria: txt(pegar(r, a.m.iCat)),
          nome: txt(pegar(r, a.m.iDesc))!,
          preco: num(pegar(r, a.m.iBase)) ?? num(pegar(r, a.m.iPre)),
          precos_planos: precos(r, a.m),
          data_fim_oferta: txt(pegar(r, a.m.iFim)),
        });
      }
    }
  }

  const referencia: Record<string, string[][]> = {};
  for (const n of nomes) {
    if ([abaRev, abaAces, abaTrade].includes(n)) continue;
    referencia[n] = linhas(wb.Sheets[n])
      .filter((r) => r.some((c) => txt(c)))
      .slice(0, 600)
      .map((r) => {
        const s = r.map((c) => txt(c) ?? "");
        while (s.length && !s[s.length - 1]) s.pop();
        return s;
      });
  }

  return { dataInicio: dataInicio(rowsRev), aparelhos, acessorios, referencia };
}
