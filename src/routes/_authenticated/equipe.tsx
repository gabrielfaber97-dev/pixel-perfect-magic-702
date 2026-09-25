import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { alterarConsultorLoja, criarConsultorLoja, excluirConsultorLoja } from "@/lib/lojas.functions";
import { ehGestao, useSessao } from "@/lib/dados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/equipe")({
  head: () => ({
    meta: [
      { title: "Equipe da loja | Rocha Sales" },
      { name: "description", content: "Gerente cadastra e gerencia os logins dos consultores da loja." },
      { property: "og:title", content: "Equipe da loja | Rocha Sales" },
      { property: "og:description", content: "Cadastro de consultores da loja." },
    ],
  }),
  component: Equipe,
});

function Equipe() {
  const { data: sessao } = useSessao();
  const qc = useQueryClient();
  const criar = useServerFn(criarConsultorLoja);
  const alterar = useServerFn(alterarConsultorLoja);
  const excluir = useServerFn(excluirConsultorLoja);
  const [nome, setNome] = useState("");
  const [pin, setPin] = useState("");
  const [gerente, setGerente] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const lojaId = sessao?.loja?.id;

  const { data: equipe } = useQuery({
    queryKey: ["equipe-loja", lojaId],
    enabled: Boolean(lojaId),
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, nome, ativo, pin_hash").eq("store_id", lojaId!).order("nome");
      return data ?? [];
    },
  });

  if (!ehGestao(sessao?.papeis)) return <p className="text-sm text-muted-foreground">Apenas o gerente da loja acessa esta tela.</p>;
  if (!lojaId) return <p className="text-sm text-muted-foreground">Seu usuário não está ligado a uma loja.</p>;

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{4}$|^\d{6}$/.test(pin)) return void toast.error("PIN deve ter 4 ou 6 dígitos.");
    setSalvando(true);
    try {
      const r = await criar({ data: { nome, pin, gerente } });
      if (!r.ok) return void toast.error(r.mensagem);
      toast.success(`${nome} cadastrado!`);
      setNome("");
      setPin("");
      setGerente(false);
      qc.invalidateQueries({ queryKey: ["equipe-loja"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao cadastrar.");
    } finally {
      setSalvando(false);
    }
  }

  async function mudar(id: string, dados: { ativo?: boolean; pin?: string }) {
    try {
      await alterar({ data: { consultorId: id, ...dados } });
      toast.success("Atualizado.");
      qc.invalidateQueries({ queryKey: ["equipe-loja"] });
    } catch {
      toast.error("Não foi possível atualizar.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Equipe da loja</h1>
        <p className="text-sm text-muted-foreground">{sessao?.loja?.nome}</p>
      </div>

      <form onSubmit={cadastrar} className="card-grande space-y-3 p-4">
        <p className="flex items-center gap-2 font-semibold">
          <UserPlus className="size-5 text-primary" /> Novo consultor
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="eq-nome" className="text-xs">Nome</Label>
            <Input id="eq-nome" className="h-11" value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="eq-pin" className="text-xs">PIN (4 ou 6 dígitos)</Label>
            <Input id="eq-pin" className="h-11" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={gerente} onChange={(e) => setGerente(e.target.checked)} /> Também é gerente
        </label>
        <Button type="submit" className="h-11 w-full" disabled={salvando || nome.trim().length < 2}>
          {salvando ? <Loader2 className="size-4 animate-spin" /> : "CADASTRAR"}
        </Button>
      </form>

      <div className="space-y-2">
        {equipe?.map((p) => (
          <div key={p.id} className="card-grande flex flex-wrap items-center justify-between gap-2 p-3">
            <div>
              <p className="font-semibold">{p.nome}</p>
              <p className="text-xs text-muted-foreground">
                {p.ativo ? "Ativo" : "Inativo"} · {p.pin_hash ? "com PIN" : "sem PIN"}
              </p>
            </div>
            {p.id !== sessao?.userId && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const novo = window.prompt("Novo PIN (4 ou 6 dígitos)");
                    if (novo && /^\d{4}$|^\d{6}$/.test(novo)) void mudar(p.id, { pin: novo });
                    else if (novo) toast.error("PIN inválido.");
                  }}
                >
                  Trocar PIN
                </Button>
                <Button size="sm" variant={p.ativo ? "destructive" : "secondary"} onClick={() => void mudar(p.id, { ativo: !p.ativo })}>
                  {p.ativo ? "Desativar" : "Ativar"}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={async () => {
                    if (!window.confirm(`Excluir o login de ${p.nome}? Essa ação não pode ser desfeita.`)) return;
                    try {
                      await excluir({ data: { consultorId: p.id } });
                      toast.success("Consultor excluído.");
                      qc.invalidateQueries({ queryKey: ["equipe-loja"] });
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "Não foi possível excluir.");
                    }
                  }}
                >
                  Excluir
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
