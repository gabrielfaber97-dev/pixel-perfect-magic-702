import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useCatalogo, useExcluirRegistro, useSalvarRegistro } from "@/lib/dados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export type CampoEditor = {
  nome: string;
  rotulo: string;
  tipo?: "texto" | "numero" | "moeda" | "data" | "booleano" | "longo" | "opcoes";
  opcoes?: string[];
  colunaLarga?: boolean;
};

type Registro = Record<string, unknown> & { id: string };

type Props = {
  tabela: "plans" | "devices" | "device_specs" | "internet_plans" | "services" | "accessories" | "insurance_products" | "stores";
  titulo: string;
  descricao?: string;
  campos: CampoEditor[];
  resumo: (r: Registro) => string;
  ordem?: string;
};

export function EditorCatalogo({ tabela, titulo, descricao, campos, resumo, ordem }: Props) {
  const { data: registros, isLoading } = useCatalogo<Registro>(tabela, ordem ?? "created_at");
  const salvar = useSalvarRegistro(tabela);
  const excluir = useExcluirRegistro(tabela);
  const [editando, setEditando] = useState<Registro | "novo" | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});

  function abrir(r: Registro | "novo") {
    setEditando(r);
    setForm(r === "novo" ? {} : { ...r });
  }

  async function gravar() {
    const valores: Record<string, unknown> = {};
    for (const campo of campos) {
      const v = form[campo.nome];
      if (v === undefined) continue;
      if (campo.tipo === "numero" || campo.tipo === "moeda") {
        valores[campo.nome] = v === "" || v === null ? null : Number(String(v).replace(",", "."));
      } else if (campo.tipo === "booleano") {
        valores[campo.nome] = Boolean(v);
      } else {
        valores[campo.nome] = v === "" ? null : v;
      }
    }
    try {
      await salvar.mutateAsync({ id: editando === "novo" ? undefined : (editando as Registro).id, valores });
      toast.success("Registro salvo.");
      setEditando(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">{titulo}</h2>
          {descricao && <p className="text-xs text-muted-foreground">{descricao}</p>}
        </div>
        <Button size="sm" onClick={() => abrir("novo")}>
          <Plus className="size-4" /> Novo
        </Button>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {!isLoading && (registros ?? []).length === 0 && (
        <p className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
          Nada cadastrado ainda. Use “Novo” para alimentar esta tabela.
        </p>
      )}

      <div className="divide-y rounded-xl border bg-card">
        {registros?.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 p-3 text-sm">
            <span className="min-w-0 truncate">{resumo(r)}</span>
            <div className="flex shrink-0 gap-1">
              <Button variant="ghost" size="icon" onClick={() => abrir(r)} aria-label="Editar">
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Excluir"
                onClick={async () => {
                  try {
                    await excluir.mutateAsync(r.id);
                    toast.success("Registro excluído.");
                  } catch {
                    toast.error("Não foi possível excluir.");
                  }
                }}
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {editando && (
        <div className="card-grande space-y-3 p-4">
          <h3 className="text-sm font-semibold">{editando === "novo" ? "Novo registro" : "Editar registro"}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {campos.map((campo) => {
              const valor = form[campo.nome];
              return (
                <div key={campo.nome} className={campo.colunaLarga || campo.tipo === "longo" ? "sm:col-span-2" : ""}>
                  <Label className="text-xs">{campo.rotulo}</Label>
                  {campo.tipo === "booleano" ? (
                    <div className="mt-2">
                      <Switch
                        checked={Boolean(valor ?? true)}
                        onCheckedChange={(v) => setForm({ ...form, [campo.nome]: v })}
                      />
                    </div>
                  ) : campo.tipo === "longo" ? (
                    <Textarea
                      className="mt-1"
                      value={String(valor ?? "")}
                      onChange={(e) => setForm({ ...form, [campo.nome]: e.target.value })}
                    />
                  ) : campo.tipo === "opcoes" ? (
                    <select
                      className="mt-1 h-10 w-full rounded-lg border bg-background px-3 text-sm"
                      value={String(valor ?? "")}
                      onChange={(e) => setForm({ ...form, [campo.nome]: e.target.value })}
                    >
                      <option value="">Selecione…</option>
                      {campo.opcoes?.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      className="mt-1"
                      type={campo.tipo === "data" ? "date" : "text"}
                      inputMode={campo.tipo === "moeda" || campo.tipo === "numero" ? "decimal" : undefined}
                      value={String(valor ?? "")}
                      onChange={(e) => setForm({ ...form, [campo.nome]: e.target.value })}
                    />
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex gap-2">
            <Button onClick={gravar} disabled={salvar.isPending}>
              Salvar
            </Button>
            <Button variant="ghost" onClick={() => setEditando(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
