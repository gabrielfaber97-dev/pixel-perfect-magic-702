import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, FileSpreadsheet, History, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lerQuadroGestao, type Pilar, type QuadroLido } from "@/lib/metas";
import { importarQuadroGestao, resolverPendencia } from "@/lib/metas.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function dataBR(s: string | null | undefined) {
  if (!s) return "—";
  const d = new Date(s.length === 10 ? s + "T12:00:00" : s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString("pt-BR");
}

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}


export function usePilares() {
  return useQuery({
    queryKey: ["pillars"],
    queryFn: async () => {
      const { data, error } = await supabase.from("pillars").select("slug, nome, aliases, ordem, ativo").eq("ativo", true).order("ordem");
      if (error) throw error;
      return (data ?? []) as Pilar[];
    },
  });
}

export function GestaoMetas({ daLoja = false }: { daLoja?: boolean }) {
  const qc = useQueryClient();
  const pilares = usePilares();
  const importar = useServerFn(importarQuadroGestao);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [lido, setLido] = useState<QuadroLido | null>(null);
  const [dataRef, setDataRef] = useState("");
  const [lendo, setLendo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [relatorio, setRelatorio] = useState<null | { lojas: number; consultores: number; registros: number; pendencias: number; erros: number; data: string }>(null);

  const imports = useQuery({
    queryKey: ["performance_imports"],
    queryFn: async () => {
      const { data } = await supabase.from("performance_imports").select("*").order("created_at", { ascending: false }).limit(30);
      return data ?? [];
    },
  });

  async function ler(f: File) {
    setArquivo(f);
    setLido(null);
    setRelatorio(null);
    setLendo(true);
    try {
      const r = await lerQuadroGestao(f, pilares.data ?? []);
      setLido(r);
      setDataRef(r.reference_date ?? "");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível ler a planilha.");
    } finally {
      setLendo(false);
    }
  }

  async function enviar(substituir: boolean) {
    if (!lido || !arquivo || !dataRef) return;
    setSalvando(true);
    try {
      const r = await importar({ data: { arquivo: arquivo.name, reference_date: dataRef, substituir, erros: lido.erros, lojas: lido.lojas } });
      if (r.existe) {
        if (window.confirm(`Já existe importação para ${dataBR(dataRef)}. Substituir dados desta data?`)) return void (await enviar(true));
        return;
      }
      setRelatorio({ ...r, data: dataRef });
      setLido(null);
      void qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar.");
    } finally {
      setSalvando(false);
    }
  }

  const consultores = lido?.lojas.reduce((s, l) => s + l.consultores.length, 0) ?? 0;

  return (
    <div className="space-y-6">
      <section className="card-grande space-y-4 p-5">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-0.5 size-6 text-primary" />
          <div>
            <h2 className="text-lg font-bold">Importar Quadro de Gestão</h2>
            <p className="text-sm text-muted-foreground">
              Envie a planilha diária (.xlsx ou .xlsm). O sistema lê todas as abas "Gestão [loja]", salva a foto do dia e
              atualiza os painéis de performance de consultores e gerentes.
            </p>
          </div>
        </div>
        <Input type="file" accept=".xlsx,.xlsm" disabled={lendo || salvando} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void ler(f); }} />
        {lendo && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Lendo planilha (arquivos grandes podem levar até 1 minuto)…
          </p>
        )}
        {lido && (
          <div className="space-y-3 rounded-2xl border bg-secondary/40 p-4">
            <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
              <Box t="Lojas" v={String(lido.lojas.length)} />
              <Box t="Consultores" v={String(consultores)} />
              <Box t="Registros" v={String(lido.lojas.reduce((s, l) => s + l.linhas.length, 0))} />
              <Box t="Avisos" v={String(lido.erros.length)} />
            </div>
            {lido.reference_date && lido.reference_date !== hojeLocal() && (
              <div className="flex gap-2 rounded-xl border border-destructive bg-destructive/10 p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="space-y-1">
                  <p className="font-bold text-destructive">Esta planilha foi calculada em {dataBR(lido.reference_date)}, não hoje ({dataBR(hojeLocal())}).</p>
                  <p>
                    Tendências, atingimento médio e dias trabalhados da planilha usam a data de hoje. Quando você abre o arquivo no Excel,
                    ele refaz essas contas com a data do dia, e os números mudam. O sistema grava os números como estão salvos no arquivo,
                    ou seja, os de {dataBR(lido.reference_date)}.
                  </p>
                  <p className="font-semibold">Para ficar igual ao que você vê hoje no Excel: abra a planilha, salve (Ctrl+S) e envie de novo.</p>
                </div>
              </div>
            )}
            <label className="block text-sm font-medium">
              Data de referência
              <Input type="date" value={dataRef} onChange={(e) => setDataRef(e.target.value)} className="mt-1" />
            </label>
            {lido.erros.length > 0 && (
              <ul className="space-y-1 text-xs text-destructive">
                {lido.erros.map((e) => <li key={e}>• {e}</li>)}
              </ul>
            )}
            <div className="max-h-56 overflow-auto rounded-xl border bg-background text-xs">
              {lido.lojas.map((l) => (
                <div key={l.filial_nome} className="flex justify-between border-b p-2">
                  <span className="font-medium">{l.filial_nome}</span>
                  <span className="text-muted-foreground">{l.consultores.length} consultores · {l.dias_realizados ?? "?"}/{l.dias_mes ?? "?"} dias</span>
                </div>
              ))}
            </div>
            <Button className="h-12 w-full text-base" disabled={salvando || !dataRef} onClick={() => void enviar(false)}>
              {salvando ? <Loader2 className="size-4 animate-spin" /> : "CONFIRMAR IMPORTAÇÃO"}
            </Button>
          </div>
        )}
        {relatorio && (
          <div className="rounded-2xl border border-primary/40 bg-primary/5 p-4 text-sm">
            <p className="mb-2 font-bold text-primary">IMPORTAÇÃO CONCLUÍDA</p>
            <p>Data: {dataBR(relatorio.data)}</p>
            <p>Lojas processadas: {relatorio.lojas}</p>
            <p>Consultores encontrados: {relatorio.consultores}</p>
            <p>Registros atualizados: {relatorio.registros}</p>
            <p>Avisos: {relatorio.erros}</p>
            <p>Pendências de vínculo: {relatorio.pendencias}</p>
          </div>
        )}
      </section>

      {!daLoja && <Pendencias />}

      {!daLoja && <section className="card-grande space-y-3 p-5">
        <p className="flex items-center gap-1.5 font-semibold"><History className="size-4" /> Histórico de importações</p>
        {!imports.data?.length && <p className="text-sm text-muted-foreground">Nenhuma importação ainda.</p>}
        <ul className="space-y-1.5">
          {(imports.data ?? []).map((i: any) => (
            <li key={i.id} className="rounded-xl border p-2.5 text-sm">
              <p className="font-medium">{i.arquivo} · referência {dataBR(i.reference_date)}</p>
              <p className="text-xs text-muted-foreground">
                {i.lojas} lojas · {i.consultores} consultores · {i.registros} registros · {i.pendencias} pendências · {i.status === "concluida" ? "concluída" : "concluída com avisos"} · enviado em {new Date(i.created_at).toLocaleString("pt-BR")}
              </p>
            </li>
          ))}
        </ul>
      </section>}
    </div>
  );
}

function Box({ t, v }: { t: string; v: string }) {
  return (
    <div className="rounded-xl bg-background p-2">
      <p className="text-[11px] text-muted-foreground">{t}</p>
      <p className="font-bold">{v}</p>
    </div>
  );
}

function Pendencias() {
  const qc = useQueryClient();
  const resolver = useServerFn(resolverPendencia);
  const [escolha, setEscolha] = useState<Record<string, string>>({});
  const q = useQuery({
    queryKey: ["performance_links_pend"],
    queryFn: async () => {
      const [{ data: links }, { data: perfis }, { data: stores }] = await Promise.all([
        supabase.from("performance_links").select("*").eq("ignorado", false).is("user_id", null).is("store_id", null).order("filial_chave"),
        supabase.from("profiles").select("id, nome").order("nome"),
        supabase.from("stores").select("id, nome").order("nome"),
      ]);
      return { links: links ?? [], perfis: perfis ?? [], stores: stores ?? [] };
    },
  });
  const links = q.data?.links ?? [];
  if (!links.length) return null;

  async function agir(l: any, ignorar: boolean) {
    const v = escolha[l.id] ?? null;
    if (!ignorar && !v) return void toast.error("Escolha para quem vincular.");
    try {
      await resolver({ data: { id: l.id, ignorar, user_id: l.tipo === "consultor" && !ignorar ? v : null, store_id: l.tipo === "loja" && !ignorar ? v : null } });
      toast.success(ignorar ? "Registro ignorado." : "Vinculado.");
      void qc.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  }

  return (
    <section className="card-grande space-y-3 p-5">
      <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="size-4 text-destructive" /> Pendências da importação ({links.length})</p>
      <p className="text-xs text-muted-foreground">
        Lojas e consultores da planilha que não foram reconhecidos no sistema. Vincule a um cadastro existente ou ignore.
        Para criar um usuário novo, cadastre em Administração → Equipe e depois vincule aqui.
      </p>
      <ul className="max-h-[32rem] space-y-2 overflow-auto">
        {links.map((l: any) => (
          <li key={l.id} className="space-y-2 rounded-xl border p-3 text-sm">
            <p>
              <span className="font-semibold">{l.tipo === "loja" ? "Loja não vinculada" : "Consultor não vinculado"}:</span>{" "}
              {l.tipo === "loja" ? l.filial_nome : l.consultor_nome}
            </p>
            {l.tipo === "consultor" && <p className="text-xs text-muted-foreground">Filial: {l.filial_nome}</p>}
            <div className="flex flex-wrap gap-2">
              <select
                className="h-10 flex-1 rounded-md border bg-background px-2"
                value={escolha[l.id] ?? ""}
                onChange={(e) => setEscolha((s) => ({ ...s, [l.id]: e.target.value }))}
              >
                <option value="">{l.tipo === "loja" ? "Escolha a loja…" : "Escolha o usuário…"}</option>
                {(l.tipo === "loja" ? q.data!.stores : q.data!.perfis).map((o: any) => (
                  <option key={o.id} value={o.id}>{o.nome}</option>
                ))}
              </select>
              <Button size="sm" onClick={() => void agir(l, false)}>Vincular</Button>
              <Button size="sm" variant="outline" onClick={() => void agir(l, true)}>Ignorar</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
