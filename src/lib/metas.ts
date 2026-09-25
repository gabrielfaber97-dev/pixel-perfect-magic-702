// Gestão de metas: normalização, parser do Quadro de Gestão e cálculos (recalculados pelo sistema).

export type Pilar = { slug: string; nome: string; aliases: string[]; ordem: number; ativo: boolean };

export function chave(s: string | null | undefined) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v).trim();
  if (!s || s.startsWith("#")) return null;
  const limpo = s.replace(/R\$|\s|%/g, "");
  const n = limpo.includes(",") ? Number(limpo.replace(/\./g, "").replace(",", ".")) : Number(limpo);
  return Number.isFinite(n) ? n : null;
}

export type LinhaLida = { consultor_nome: string | null; pilar: string; meta: number | null; realizado: number | null; tendencia: number | null; ating_medio?: number | null; ranking?: number | null; ranking_total?: number | null };
export type LojaLida = {
  filial_nome: string;
  data: string | null;
  dias_mes: number | null;
  dias_realizados: number | null;
  dias_restantes: number | null;
  consultores: string[];
  linhas: LinhaLida[];
};
export type QuadroLido = { reference_date: string | null; lojas: LojaLida[]; erros: string[] };

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const GRUPOS: Record<string, "meta" | "realizado" | "tendencia"> = {
  "META MENSAL": "meta",
  REALIZADO: "realizado",
  "TENDENCIAS": "tendencia",
};

function lerAba(nome: string, aoa: unknown[][], pilares: Pilar[]): LojaLida | string {
  const filial = nome.replace(/^gest[aã]o\s+/i, "").trim();
  const aliasMap = new Map<string, string>();
  for (const p of pilares) {
    aliasMap.set(chave(p.nome), p.slug);
    for (const a of p.aliases) aliasMap.set(chave(a), p.slug);
  }
  let data: string | null = null;
  const dias: Record<string, number | null> = { mes: null, real: null, rest: null };
  let hdr = -1;
  for (let r = 0; r < Math.min(aoa.length, 60); r++) {
    const row = aoa[r] ?? [];
    for (let c = 0; c < row.length; c++) {
      const v = row[c];
      if (!data && v instanceof Date && r < 12) data = ymd(v);
      const k = chave(String(v ?? ""));
      const dk = k === "D MES" ? "mes" : k === "D REAL" ? "real" : k === "D REST" ? "rest" : null;
      if (dk && dias[dk] == null) {
        for (let c2 = c + 1; c2 < row.length; c2++) {
          const n = num(row[c2]);
          if (n != null) {
            dias[dk] = n;
            break;
          }
        }
      }
    }
    if (hdr < 0 && row.some((v) => chave(String(v ?? "")) === "CONSULTORES") && row.some((v) => chave(String(v ?? "")) === "META MENSAL")) hdr = r;
  }
  if (hdr < 0) return `${nome}: cabeçalho "CONSULTORES / META MENSAL" não encontrado.`;
  const h = aoa[hdr]!;
  const colNome = h.findIndex((v) => chave(String(v ?? "")) === "CONSULTORES");
  const inicios: { col: number; g: "meta" | "realizado" | "tendencia" | null }[] = [];
  h.forEach((v, c) => {
    if (v == null || v === "" || c === colNome) return;
    const k = chave(String(v));
    inicios.push({ col: c, g: GRUPOS[k] ?? null });
  });
  const colAting = h.findIndex((v) => chave(String(v ?? "")).startsWith("ATING MEDIO"));
  const sub = aoa[hdr + 1] ?? [];
  const cols: { col: number; g: "meta" | "realizado" | "tendencia"; pilar: string }[] = [];
  sub.forEach((v, c) => {
    const slug = aliasMap.get(chave(String(v ?? "")));
    if (!slug) return;
    const grupo = [...inicios].reverse().find((i) => i.col <= c);
    if (grupo?.g) cols.push({ col: c, g: grupo.g, pilar: slug });
  });
  if (!cols.some((c) => c.g === "meta") || !cols.some((c) => c.g === "realizado"))
    return `${nome}: colunas de META MENSAL / REALIZADO por pilar não encontradas.`;

  const linhas: LinhaLida[] = [];
  const consultores: string[] = [];
  const add = (nomeC: string | null, row: unknown[]) => {
    const porPilar = new Map<string, LinhaLida>();
    for (const c of cols) {
      const l = porPilar.get(c.pilar) ?? { consultor_nome: nomeC, pilar: c.pilar, meta: null, realizado: null, tendencia: null };
      l[c.g] = num(row[c.col]);
      porPilar.set(c.pilar, l);
    }
    const vals = [...porPilar.values()];
    if (colAting >= 0) for (const v of vals) v.ating_medio = num(row[colAting]);
    if (vals.every((l) => l.meta == null && l.realizado == null)) return;
    linhas.push(...vals);
  };
  for (let r = hdr + 2; r < aoa.length; r++) {
    const row = aoa[r] ?? [];
    const bruto = row[colNome];
    const k = chave(String(bruto ?? ""));
    if (k.startsWith("META LOJA")) {
      add(null, row);
      break;
    }
    if (typeof bruto !== "string" || k.length < 3 || /^[0-9 ]+$/.test(k) || String(bruto).trim().startsWith("#")) continue;
    const antes = linhas.length;
    add(String(bruto).trim(), row);
    if (linhas.length > antes) consultores.push(String(bruto).trim());
  }
  return { filial_nome: filial, data, dias_mes: dias["mes"] ?? null, dias_realizados: dias["real"] ?? null, dias_restantes: dias["rest"] ?? null, consultores, linhas };
}

export async function lerQuadroGestao(f: File, pilares: Pilar[]): Promise<QuadroLido> {
  const XLSX = await import("xlsx");
  const buf = await f.arrayBuffer();
  const nomes = XLSX.read(buf, { type: "array", bookSheets: true }).SheetNames.filter((n) => /^gest[aã]o\s+/i.test(n));
  if (!nomes.length) throw new Error('Nenhuma aba começando com "Gestão " foi encontrada na planilha.');
  const wb = XLSX.read(buf, { type: "array", sheets: nomes, cellDates: true, cellFormula: false, cellStyles: false });
  const lojas: LojaLida[] = [];
  const erros: string[] = [];
  for (const n of nomes) {
    const ws = wb.Sheets[n];
    if (!ws) continue;
    if (ws["!ref"]) {
      const range = XLSX.utils.decode_range(ws["!ref"]);
      range.e.c = Math.min(range.e.c, 60);
      range.e.r = Math.min(range.e.r, 200);
      ws["!ref"] = XLSX.utils.encode_range(range);
    }
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null });
    const r = lerAba(n, aoa, pilares);
    if (typeof r === "string") erros.push(r);
    else lojas.push(r);
  }
  // Ranking geral (aba "Ranking Consultores", bloco RANKING CONSULTORES (METAS))
  try {
    const rn = XLSX.read(buf, { type: "array", bookSheets: true }).SheetNames.find((n) => chave(n) === "RANKING CONSULTORES");
    if (rn) {
      const wr = XLSX.read(buf, { type: "array", sheets: [rn], cellFormula: false, cellStyles: false }).Sheets[rn];
      const aoa = wr ? XLSX.utils.sheet_to_json<unknown[]>(wr, { header: 1, raw: true, defval: null }) : [];
      let cRank = -1, cNome = -1, r0 = -1;
      for (let r = 0; r < Math.min(aoa.length, 10) && r0 < 0; r++) {
        const row = aoa[r] ?? [];
        for (let c = 0; c < row.length; c++) {
          if (chave(String(row[c] ?? "")) === "RANK" && chave(String(row[c + 1] ?? "")) === "CONSULTOR" && chave(String(row[c + 3] ?? "")).startsWith("ATING MEDIO")) {
            cRank = c; cNome = c + 1; r0 = r; break;
          }
        }
      }
      if (r0 >= 0) {
        const mapa = new Map<string, number>();
        for (let r = r0 + 1; r < aoa.length; r++) {
          const row = aoa[r] ?? [];
          const pos = num(row[cRank]);
          const nm = row[cNome];
          if (pos == null || typeof nm !== "string" || !nm.trim()) continue;
          const k = chave(nm);
          if (!mapa.has(k)) mapa.set(k, pos);
        }
        const total = mapa.size;
        for (const l of lojas) for (const x of l.linhas) if (x.consultor_nome) {
          const pos = mapa.get(chave(x.consultor_nome));
          if (pos != null) { x.ranking = pos; x.ranking_total = total; }
        }
      }
    }
  } catch { /* ranking é opcional */ }
  const cont = new Map<string, number>();
  for (const l of lojas) if (l.data) cont.set(l.data, (cont.get(l.data) ?? 0) + 1);
  const reference_date = [...cont.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { reference_date, lojas, erros };
}

// ---------- cálculos ----------
export type Indicador = {
  meta: number | null;
  realizado: number | null;
  falta: number | null;
  superada: number | null;
  atingimento: number | null;
  necessidade: number | null;
  media: number | null;
  projecao: number | null;
  projecaoPct: number | null;
  ritmo: number | null;
  encerrado: boolean;
  batida: boolean;
};

export function calcular(meta: number | null, realizado: number | null, diasMes: number | null, diasReal: number | null, diasRest: number | null): Indicador {
  const temMeta = meta != null && meta > 0;
  const real = realizado;
  const batida = temMeta && real != null && real >= meta!;
  const falta = temMeta && real != null ? Math.max(0, meta! - real) : null;
  const superada = temMeta && real != null && real > meta! ? real - meta! : null;
  const atingimento = temMeta && real != null ? real / meta! : null;
  const encerrado = !(diasRest != null && diasRest > 0);
  const necessidade = falta == null ? null : falta === 0 ? 0 : encerrado ? null : falta / diasRest!;
  const media = real != null && diasReal && diasReal > 0 ? real / diasReal : null;
  const projecao = media != null && diasMes ? media * diasMes : null;
  const projecaoPct = projecao != null && temMeta ? projecao / meta! : null;
  const ritmo = diasMes && diasMes > 0 && diasReal != null ? Math.min(1, diasReal / diasMes) : null;
  return { meta, realizado: real, falta, superada, atingimento, necessidade, media, projecao, projecaoPct, ritmo, encerrado, batida };
}

export type Cor = "verde" | "amarelo" | "vermelho" | "neutro";
export function corStatus(i: Indicador): Cor {
  if (i.atingimento == null) return "neutro";
  if (i.batida) return "verde";
  const ritmo = i.ritmo ?? 0;
  if (i.atingimento >= ritmo) return "amarelo";
  if (i.atingimento >= ritmo * 0.9) return "amarelo";
  return "vermelho";
}
export function corProjecao(i: Indicador): Cor {
  if (i.projecaoPct == null) return "neutro";
  if (i.projecaoPct >= 1) return "verde";
  if (i.projecaoPct >= 0.9) return "amarelo";
  return "vermelho";
}
/** Dificuldade relativa: necessidade diária em relação à produtividade atual. */
export function dificuldade(i: Indicador) {
  if (i.batida) return -1;
  if (i.necessidade == null) return 0;
  const base = i.media && i.media > 0 ? i.media : i.meta ? i.meta / 25 : 1;
  return i.necessidade / base;
}
