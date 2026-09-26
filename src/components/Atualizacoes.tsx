import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { FileSpreadsheet, FileText, History, Loader2, Plus, Trash2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import { supabase } from "@/integrations/supabase/client";
import { lerTabelaPrecos, type TabelaLida } from "@/lib/tabela-precos";
import {
  aplicarTabelaPrecos,
  desativarMapa,
  desativarTabelaPrecos,
  extrairPlanosPdf,
  reativarMapa,
  reativarTabelaPrecos,
  salvarPlanosSP,
  type PlanoExtraido,
} from "@/lib/atualizacoes.functions";
import { brl } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Atualizacoes() {
  return (
    <div className="space-y-6">
      <TabelaPrecos />
      <MapaOfertas />
    </div>
  );
}

function dataBR(s: string | null | undefined) {
  if (!s) return "—";
  const d = new Date(s.length === 10 ? s + "T12:00:00" : s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString("pt-BR");
}

function TabelaPrecos() {
  const qc = useQueryClient();
  const aplicar = useServerFn(aplicarTabelaPrecos);
  const reativar = useServerFn(reativarTabelaPrecos);
  const desativarTab = useServerFn(desativarTabelaPrecos);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [lida, setLida] = useState<TabelaLida | null>(null);
  const [lendo, setLendo] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const versoes = useQuery({
    queryKey: ["price_table_versions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("price_table_versions")
        .select("id, arquivo, data_inicio, ativa, resumo, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
  });

  async function ler(f: File) {
    setArquivo(f);
    setLida(null);
    setLendo(true);
    try {
      setLida(await lerTabelaPrecos(f));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ler a planilha.");
    } finally {
      setLendo(false);
    }
  }

  async function confirmar() {
    if (!lida || !arquivo) return;
    setSalvando(true);
    try {
      const r = await aplicar({ data: { arquivo: arquivo.name, ...lida } });
      toast.success(`Tabela ativa: ${r.novos} novos, ${r.alterados} com preço alterado, ${r.retirados} retirados.`);
      setLida(null);
      setArquivo(null);
      void qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar.");
    } finally {
      setSalvando(false);
    }
  }

  const colunas = lida ? Array.from(new Set(lida.aparelhos.flatMap((a) => Object.keys(a.precos_planos)))) : [];

  return (
    <section className="card-grande space-y-4">
      <div className="flex items-start gap-3">
        <FileSpreadsheet className="mt-0.5 size-6 text-primary" />
        <div>
          <h2 className="text-lg font-bold">Tabela de preços (Excel)</h2>
          <p className="text-sm text-muted-foreground">
            Envie a planilha nova sempre que mudar. Aparelhos, preço em cada plano, trade in, seguros e acessórios são
            atualizados; os que saírem da tabela ficam inativos.
          </p>
        </div>
      </div>
      <Input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files?.[0] && void ler(e.target.files[0])} />
      {lendo && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Lendo planilha…
        </p>
      )}
      {lida && (
        <div className="space-y-3 rounded-2xl border bg-secondary/40 p-4">
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <Resumo t="Início da tabela" v={dataBR(lida.dataInicio)} />
            <Resumo t="Aparelhos" v={String(lida.aparelhos.length)} />
            <Resumo t="Acessórios" v={String(lida.acessorios.length)} />
            <Resumo t="Colunas de plano" v={String(colunas.length)} />
          </div>
          <div className="max-h-64 overflow-auto rounded-xl border bg-background text-xs">
            <table className="w-full">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  <th className="p-2 text-left">Código</th>
                  <th className="p-2 text-left">Aparelho</th>
                  <th className="p-2 text-right">Pré</th>
                  <th className="p-2 text-right">TIM Black</th>
                  <th className="p-2 text-right">Controle</th>
                </tr>
              </thead>
              <tbody>
                {lida.aparelhos.slice(0, 40).map((a) => (
                  <tr key={a.codigo} className="border-t">
                    <td className="p-2">{a.codigo}</td>
                    <td className="p-2">{a.descricao}</td>
                    <td className="p-2 text-right">{a.preco_pre != null ? brl(a.preco_pre) : "—"}</td>
                    <td className="p-2 text-right">{a.precos_planos["TIM BLACK"] != null ? brl(a.precos_planos["TIM BLACK"]) : "—"}</td>
                    <td className="p-2 text-right">{a.precos_planos["TIM CONTROLE"] != null ? brl(a.precos_planos["TIM CONTROLE"]) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Abas guardadas como referência: {Object.keys(lida.referencia).join(", ") || "nenhuma"}.
          </p>
          <Button className="h-12 w-full text-base" onClick={() => void confirmar()} disabled={salvando}>
            {salvando ? <Loader2 className="size-4 animate-spin" /> : "CONFIRMAR E ATIVAR ESTA TABELA"}
          </Button>
        </div>
      )}
      <Historico
        itens={(versoes.data ?? []).map((v) => {
          const r = (v.resumo ?? {}) as { aparelhos?: number; novos?: number; alterados?: number };
          return {
            id: v.id,
            ativa: v.ativa,
            titulo: `${v.arquivo} · início ${dataBR(v.data_inicio)}`,
            sub: `${r.aparelhos ?? "?"} aparelhos · ${r.novos ?? 0} novos · ${r.alterados ?? 0} alterados · enviada em ${dataBR(v.created_at)}`,
          };
        })}
        onReativar={async (id) => {
          await reativar({ data: { id } });
          toast.success("Versão reativada.");
          void qc.invalidateQueries();
        }}
        onDesativar={async () => {
          await desativarTab({});
          toast.success("Tabela de preços desativada.");
          void qc.invalidateQueries();
        }}
      />
    </section>
  );
}

function MapaOfertas() {
  const qc = useQueryClient();
  const extrair = useServerFn(extrairPlanosPdf);
  const salvar = useServerFn(salvarPlanosSP);
  const reativar = useServerFn(reativarMapa);
  const desativarMap = useServerFn(desativarMapa);
  const [arquivos, setArquivos] = useState<string[]>([]);
  const [planos, setPlanos] = useState<PlanoExtraido[] | null>(null);
  const [progresso, setProgresso] = useState<string | null>(null);
  const planosRef = useRef<PlanoExtraido[] | null>(null);
  useEffect(() => {
    planosRef.current = planos;
  }, [planos]);
  const [salvando, setSalvando] = useState(false);

  const versoes = useQuery({
    queryKey: ["offer_map_versions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("offer_map_versions")
        .select("id, arquivo, ativa, planos, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      return data ?? [];
    },
  });

  async function processarVarios(lista: File[]) {
    setArquivos((a) => [...a, ...lista.map((f) => f.name)]);
    try {
      const tarefas: { nome: string; pag: number; b64: string }[] = [];
      for (const f of lista) {
        const origem = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true });
        for (let i = 0; i < origem.getPageCount(); i++) {
          const doc = await PDFDocument.create();
          const [pg] = await doc.copyPages(origem, [i]);
          doc.addPage(pg!);
          const bytes = await doc.save();
          let bin = "";
          for (let k = 0; k < bytes.length; k += 0x8000) bin += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
          tarefas.push({ nome: f.name, pag: i + 1, b64: btoa(bin) });
        }
      }
      let feitas = 0;
      setProgresso(`Lendo ${tarefas.length} páginas… 0 de ${tarefas.length}`);
      const todos: PlanoExtraido[] = [];
      let fila = 0;
      const trabalhador = async () => {
        while (fila < tarefas.length) {
          const t = tarefas[fila++]!;
          let r: { planos: PlanoExtraido[]; erro: string | null } = { planos: [], erro: null };
          for (let tentativa = 0; tentativa < 2; tentativa++) {
            try {
              r = await extrair({ data: { pdfBase64: t.b64, paginas: String(t.pag) } });
              if (!r.erro) break;
            } catch (e) {
              r = { planos: [], erro: e instanceof Error ? e.message : "falha" };
            }
          }
          if (r.erro) toast.warning(`${t.nome}, página ${t.pag}: ${r.erro}`);
          todos.push(...r.planos);
          feitas++;
          setProgresso(`Lendo ${tarefas.length} páginas… ${feitas} de ${tarefas.length} (${todos.length} planos encontrados)`);
        }
      };
      await Promise.all(Array.from({ length: 4 }, trabalhador));
      const unicos = new Map<string, PlanoExtraido>();
      for (const p0 of [...(planosRef.current ?? []), ...todos]) {
        const p = { ...p0 };
        const mov = String(p.movimentacao ?? "").toUpperCase();
        if (p.preco != null) {
          if (mov.includes("PORTA") && p.preco_portabilidade == null) p.preco_portabilidade = p.preco;
          else if ((mov.includes("GROSS") || mov.includes("MIGRA") || mov.includes("NOVA")) && p.preco_gross_migra == null) p.preco_gross_migra = p.preco;
        }
        const k = String(p.nome ?? "").toUpperCase().replace(/\s+/g, " ").trim();
        const atual = unicos.get(k);
        if (!atual) {
          unicos.set(k, p);
          continue;
        }
        const m: any = { ...atual };
        for (const [c, v] of Object.entries(p)) if (m[c] == null && v != null) m[c] = v;
        if (m.movimentacao !== p.movimentacao) m.movimentacao = null;
        unicos.set(k, m);
      }
      planosRef.current = Array.from(unicos.values());
      setPlanos(planosRef.current);
      toast.success(`${todos.length} planos lidos. Confira a lista e clique em SALVAR PLANOS.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ler o PDF.");
    } finally {
      setProgresso(null);
    }
  }

  function editar(i: number, campo: keyof PlanoExtraido, valor: string) {
    setPlanos((ps) =>
      ps!.map((p, j) =>
        j !== i
          ? p
          : {
              ...p,
              [campo]: ["preco", "preco_nao_fidelizado", "preco_gross_migra", "preco_portabilidade", "preco_por_pessoa"].includes(campo)
                ? valor === ""
                  ? null
                  : Number(valor.replace(",", "."))
                : valor || null,
            },
      ),
    );
  }

  async function confirmar() {
    if (!planos) return;
    setSalvando(true);
    try {
      const r = await salvar({
        data: {
          arquivo: arquivos.length ? arquivos.join(" + ") : "Cadastro manual",
          planos: planos.filter((p) => p.nome.trim()),
          // Cadastro manual (sem PDF) acrescenta aos planos ativos em vez de substituir o mapa.
          acrescentar: arquivos.length === 0,
        },
      });
      toast.success(`${r.total} planos ativos.`);
      setPlanos(null);
      setArquivos([]);
      void qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar planos.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="card-grande space-y-4">
      <div className="flex items-start gap-3">
        <FileText className="mt-0.5 size-6 text-primary" />
        <div>
          <h2 className="text-lg font-bold">Mapa de planos e focos de oferta (PDF)</h2>
          <p className="text-sm text-muted-foreground">
            Envie um ou vários PDFs (a IA copia todos os planos do arquivo) e/ou cadastre planos à mão. Tudo entra
            na mesma lista para você conferir antes de salvar.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          className="flex-1"
          type="file"
          accept=".pdf"
          multiple
          onChange={(e) => {
            const fs = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (fs.length) void processarVarios(fs);
          }}
          disabled={!!progresso}
        />
        <Button
          variant="outline"
          onClick={() => setPlanos((ps) => [{ nome: "", preco: null, preco_nao_fidelizado: null, preco_gross_migra: null, preco_portabilidade: null, gb: null, foco_oferta: null, beneficios: null } as unknown as PlanoExtraido, ...(ps ?? [])])}
        >
          <Plus className="size-4" /> Adicionar plano manual
        </Button>
      </div>
      {arquivos.length > 0 && <p className="text-xs text-muted-foreground">Arquivos lidos: {arquivos.join(", ")}</p>}
      {progresso && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {progresso}
        </p>
      )}
      {planos && (
        <div className="space-y-3 rounded-2xl border bg-secondary/40 p-4">
          <p className="text-sm font-semibold">{planos.length} planos na lista — revise:</p>
          <div className="max-h-[28rem] space-y-2 overflow-auto">
            {planos.map((p, i) => (
              <div key={i} className="grid gap-2 rounded-xl border bg-background p-3 sm:grid-cols-7">
                <Input className="sm:col-span-2" value={p.nome} onChange={(e) => editar(i, "nome", e.target.value)} placeholder="Nome" />
                <Input value={p.gb ?? ""} onChange={(e) => editar(i, "gb", e.target.value)} placeholder="GB" />
                <Input value={p.preco_nao_fidelizado ?? ""} onChange={(e) => editar(i, "preco_nao_fidelizado", e.target.value)} placeholder="Não fidel. R$" />
                <Input value={p.preco_gross_migra ?? p.preco ?? ""} onChange={(e) => editar(i, "preco_gross_migra", e.target.value)} placeholder="Gross/Migra R$" />
                <Input value={p.preco_portabilidade ?? ""} onChange={(e) => editar(i, "preco_portabilidade", e.target.value)} placeholder="Portabilidade R$" />
                <Button variant="ghost" size="icon" onClick={() => setPlanos((ps) => ps!.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4 text-destructive" />
                </Button>
                <Input className="sm:col-span-3" value={p.foco_oferta ?? ""} onChange={(e) => editar(i, "foco_oferta", e.target.value)} placeholder="Foco de oferta" />
                <Input className="sm:col-span-3" value={p.beneficios ?? ""} onChange={(e) => editar(i, "beneficios", e.target.value)} placeholder="Benefícios" />
              </div>
            ))}
          </div>
          <Button className="h-12 w-full text-base" onClick={() => void confirmar()} disabled={salvando}>
            {salvando ? <Loader2 className="size-4 animate-spin" /> : "SALVAR PLANOS"}
          </Button>
        </div>
      )}
      <Historico
        itens={(versoes.data ?? []).map((v) => ({
          id: v.id,
          ativa: v.ativa,
          titulo: v.arquivo,
          sub: `${Array.isArray(v.planos) ? v.planos.length : 0} planos · enviado em ${dataBR(v.created_at)}`,
        }))}
        onReativar={async (id) => {
          await reativar({ data: { id } });
          toast.success("Mapa reativado.");
          void qc.invalidateQueries();
        }}
        onDesativar={async () => {
          await desativarMap({});
          toast.success("Tabela de planos desativada.");
          void qc.invalidateQueries();
        }}
      />
    </section>
  );
}

function Resumo({ t, v }: { t: string; v: string }) {
  return (
    <div className="rounded-xl bg-background p-2">
      <p className="text-[11px] text-muted-foreground">{t}</p>
      <p className="font-bold">{v}</p>
    </div>
  );
}

function Historico({
  itens,
  onReativar,
  onDesativar,
}: {
  itens: { id: string; ativa: boolean; titulo: string; sub: string }[];
  onReativar: (id: string) => Promise<void>;
  onDesativar: () => Promise<void>;
}) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  if (!itens.length) return null;
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <History className="size-4" /> Histórico
      </p>
      <ul className="space-y-1.5">
        {itens.map((v) => (
          <li key={v.id} className="flex items-center justify-between gap-2 rounded-xl border p-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{v.titulo}</p>
              <p className="text-xs text-muted-foreground">{v.sub}</p>
            </div>
            {v.ativa ? (
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">ATIVA</span>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={!!ocupado}
                  onClick={async () => {
                    if (!window.confirm("Desativar esta tabela? Os preços/planos dela deixam de aparecer no sistema.")) return;
                    setOcupado(v.id);
                    try {
                      await onDesativar();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Erro");
                    } finally {
                      setOcupado(null);
                    }
                  }}
                >
                  {ocupado === v.id ? <Loader2 className="size-4 animate-spin" /> : "Desativar"}
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={!!ocupado}
                onClick={async () => {
                  setOcupado(v.id);
                  try {
                    await onReativar(v.id);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Erro");
                  } finally {
                    setOcupado(null);
                  }
                }}
              >
                {ocupado === v.id ? <Loader2 className="size-4 animate-spin" /> : "Voltar para esta"}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
