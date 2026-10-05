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

export type LinhaLida = { consultor_nome: string | null; pilar: string; meta: number | null; realizado: number | null; tendencia: number | null; ating_medio?: number | null; ranking?: number | null; ranking_total?: number | null; ranking_pilar?: number | null; ranking_pilar_total?: number | null };
export type LojaLida = {
  filial_nome: string;
  ating_medio_loja?: number | null;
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
  // A média oficial da loja vem do consolidado "Ranking PDVS - Metas",
  // no bloco "Atingimento Metas Médio" / "Atingimento Médio Loja".
  try {
    const nomeRankingPdv = XLSX.read(buf, { type: "array", bookSheets: true }).SheetNames.find((n) => {
      const k = chave(n);
      return k.includes("RANKING PDV") && k.includes("META");
    });
    if (nomeRankingPdv) {
      const wsRanking = XLSX.read(buf, { type: "array", sheets: [nomeRankingPdv], cellFormula: false, cellStyles: false }).Sheets[nomeRankingPdv];
      const aoaRanking = wsRanking ? XLSX.utils.sheet_to_json<unknown[]>(wsRanking, { header: 1, raw: true, defval: null }) : [];
      const medias = new Map<string, number>();
      for (let r = 0; r < aoaRanking.length; r++) {
        const row = aoaRanking[r] ?? [];
        for (let c = 0; c < row.length; c++) {
          const titulo = chave(String(row[c] ?? ""));
          if (!titulo.startsWith("ATINGIMENTO") || !titulo.includes("MEDIO")) continue;
          for (let r2 = r; r2 < aoaRanking.length; r2++) {
            const linha = aoaRanking[r2] ?? [];
            const nomeLoja = linha[c + 1];
            const media = num(linha[c + 2]);
            const nomeChave = chave(typeof nomeLoja === "string" ? nomeLoja : "");
            if (nomeChave.startsWith("MEDIA TOTAL") || nomeChave.endsWith(" TOTAL")) break;
            if (nomeChave && media != null) medias.set(nomeChave, media);
          }
        }
      }
      const tokens = (s: string) => chave(s)
        .replace(/\bSJC\b/g, "SAO JOSE")
        .split(" ")
        .filter((x) => x.length > 1 && x !== "PATIO");
      for (const loja of lojas) {
        const alvo = tokens(loja.filial_nome);
        const correspondencias = [...medias.entries()].filter(([nome]) => {
          const candidato = tokens(nome);
          const [menor, maior] = alvo.length <= candidato.length ? [alvo, candidato] : [candidato, alvo];
          return menor.length > 0 && menor.every((x) => maior.includes(x));
        });
        if (correspondencias.length === 1) loja.ating_medio_loja = correspondencias[0]![1];
      }
    }
  } catch { /* consolidado de lojas é opcional em planilhas antigas */ }
  // Ranking geral (aba "Ranking Consultores", bloco RANKING CONSULTORES (METAS))
  try {
    const nomesAbas = XLSX.read(buf, { type: "array", bookSheets: true }).SheetNames;
    const rn = nomesAbas.find((n) => /^RANKING CVS?$/.test(chave(n))) ?? nomesAbas.find((n) => chave(n) === "RANKING CONSULTORES");
    if (rn) {
      const wr = XLSX.read(buf, { type: "array", sheets: [rn], cellFormula: false, cellStyles: false }).Sheets[rn];
      const aoa = wr ? XLSX.utils.sheet_to_json<unknown[]>(wr, { header: 1, raw: true, defval: null }) : [];
      let cRank = -1, cNome = -1, cAting = -1, r0 = -1;
      for (let r = 0; r < Math.min(aoa.length, 10) && r0 < 0; r++) {
        const row = aoa[r] ?? [];
        for (let c = 0; c < row.length; c++) {
          if (chave(String(row[c] ?? "")) !== "RANK") continue;
          const k = (i: number) => chave(String(row[i] ?? ""));
          const nomeC = [c + 1, c + 2].find((i) => k(i) === "CONSULTOR" || k(i) === "VENDEDOR");
          const atingC = [c + 2, c + 3, c + 4, c + 5].find((i) => k(i).startsWith("ATING"));
          if (nomeC != null && atingC != null) { cRank = c; cNome = nomeC; cAting = atingC; r0 = r; break; }
        }
      }
      if (r0 >= 0) {
        // Ranking CVs: posição e ATING. MÉDIO METAS exatamente como na planilha.
        const mapa = new Map<string, { pos: number; filial: string; ating: number | null }[]>();
        let total = 0;
        for (let r = r0 + 1; r < aoa.length; r++) {
          const row = aoa[r] ?? [];
          const pos = num(row[cRank]);
          const nm = row[cNome];
          if (pos == null || typeof nm !== "string" || !nm.trim() || nm.trim().startsWith("#")) continue;
          const k = chave(nm);
          const lista = mapa.get(k) ?? [];
          lista.push({ pos, filial: String(row[cNome + 1] ?? ""), ating: num(row[cNome + 2]) });
          mapa.set(k, lista);
          total = Math.max(total, pos);
        }
        const tk = (s: string) => chave(s).replace(/\bSJC\b/g, "SAO JOSE").split(" ").filter((w) => w.length > 1 && w !== "PATIO");
        const mesmaLoja = (a: string, b: string) => {
          const x = tk(a), y = tk(b);
          const [m, M] = x.length <= y.length ? [x, y] : [y, x];
          return m.length > 0 && m.every((w) => M.includes(w));
        };
        for (const l of lojas) for (const x of l.linhas) if (x.consultor_nome) {
          const lista = mapa.get(chave(x.consultor_nome)) ?? [];
          const achado = lista.length === 1 ? lista[0] : lista.find((e) => mesmaLoja(e.filial, l.filial_nome));
          if (achado) {
            x.ranking = achado.pos;
            x.ranking_total = total;
            if (achado.ating != null) x.ating_medio = achado.ating;
          }
        }
      }
      // Rankings por pilar (RANKING SERVIÇOS / APARELHOS / ACESSÓRIOS / PITZI)
      const alias = new Map<string, string>();
      for (const p of pilares) { alias.set(chave(p.nome), p.slug); for (const a of p.aliases) alias.set(chave(a), p.slug); }
      if (pilares.some((p) => p.slug === "seguros")) alias.set("PITZI", "seguros");
      for (let r = 0; r < Math.min(aoa.length, 5); r++) {
        const row = aoa[r] ?? [];
        for (let c = 0; c < row.length; c++) {
          const t = chave(String(row[c] ?? ""));
          if (!t.startsWith("RANKING ")) continue;
          const slug = alias.get(t.slice(8).trim());
          if (!slug) continue;
          let hr = -1;
          for (let r2 = r; r2 < Math.min(aoa.length, r + 5); r2++) if (chave(String(aoa[r2]?.[c] ?? "")) === "RANK") { hr = r2; break; }
          if (hr < 0) continue;
          const m = new Map<string, number>();
          let maxPos = 0;
          for (let r2 = hr + 1; r2 < aoa.length; r2++) {
            const rw = aoa[r2] ?? [];
            const pos = num(rw[c]);
            const nm = rw[c + 1];
            if (pos == null || typeof nm !== "string" || !nm.trim()) continue;
            const k = chave(nm);
            if (!m.has(k)) m.set(k, pos);
            maxPos = Math.max(maxPos, pos);
          }
          for (const l of lojas) for (const x of l.linhas) if (x.consultor_nome && x.pilar === slug) {
            const pos = m.get(chave(x.consultor_nome));
            if (pos != null) { x.ranking_pilar = pos; x.ranking_pilar_total = maxPos; }
          }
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

export function calcular(meta: number | null, realizado: number | null, diasMes: number | null, diasReal: number | null, diasRest: number | null, tendenciaPlanilha: number | null = null): Indicador {
  const temMeta = meta != null && meta > 0;
  const real = realizado;
  const batida = temMeta && real != null && real >= meta!;
  const falta = temMeta && real != null ? Math.max(0, meta! - real) : null;
  const superada = temMeta && real != null && real > meta! ? real - meta! : null;
  const atingimento = temMeta && real != null ? real / meta! : null;
  const encerrado = !(diasRest != null && diasRest > 0);
  const necessidade = falta == null ? null : falta === 0 ? 0 : encerrado ? null : falta / diasRest!;
  const media = real != null && diasReal && diasReal > 0 ? real / diasReal : null;
  // A projeção usa a "% TENDÊNCIAS" da planilha quando existe.
  const projecaoPct = temMeta && tendenciaPlanilha != null ? tendenciaPlanilha : media != null && diasMes && temMeta ? (media * diasMes) / meta! : null;
  const projecao = projecaoPct != null && temMeta ? projecaoPct * meta! : null;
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

/* ---------- Dias de trabalho ponderados por tipo de loja ---------- */
// Shopping: seg–sáb dia inteiro; domingo e feriado meio período (14h–20h) = 0,5.
// Centro: seg–sex dia inteiro; sábado meio período = 0,5; domingo e feriado fechada.
export type TipoLoja = "shopping" | "centro";
export function tipoLoja(nome: string | null | undefined): TipoLoja {
  return chave(nome).includes("SHOPPING") ? "shopping" : "centro";
}
function pascoa(ano: number) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(ano, mes - 1, dia);
}
const DIA = 86400000;
function feriados(ano: number) {
  const fixos = ["01-01", "04-21", "05-01", "07-09", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"];
  const s = new Set(fixos.map((f) => `${ano}-${f}`));
  const p = pascoa(ano);
  for (const off of [-2, 60]) s.add(new Date(p + off * DIA).toISOString().slice(0, 10)); // Sexta Santa, Corpus Christi
  return s;
}
export function pesoDia(iso: string, tipo: TipoLoja) {
  const d = new Date(`${iso}T12:00:00Z`);
  const semana = d.getUTCDay();
  const feriado = feriados(d.getUTCFullYear()).has(iso);
  if (tipo === "shopping") return feriado || semana === 0 ? 0.5 : 1;
  if (feriado || semana === 0) return 0;
  return semana === 6 ? 0.5 : 1;
}
/** Dias do mês ponderados. Realizados = dias antes da data de referência; restantes = da data até o fim do mês. */
export function diasPonderados(referencia: string, tipo: TipoLoja) {
  const [y, m, d] = referencia.split("-").map(Number);
  const ultimo = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  let mes = 0, real = 0;
  for (let dia = 1; dia <= ultimo; dia++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const p = pesoDia(iso, tipo);
    mes += p;
    if (dia < d!) real += p;
  }
  return { dias_mes: mes, dias_realizados: real, dias_restantes: mes - real };
}
