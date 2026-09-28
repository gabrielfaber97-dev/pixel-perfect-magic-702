import { createFileRoute, Link } from "@tanstack/react-router";
import { Target } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { definirPin } from "@/lib/auth.functions";
import { useCatalogo, useSessao } from "@/lib/dados";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/perfil")({
  head: () => ({
    meta: [
      { title: "Meu perfil | Rocha Sales" },
      { name: "description", content: "Dados do consultor, loja e cadastro do PIN de acesso rápido." },
      { property: "og:title", content: "Meu perfil | Rocha Sales" },
      { property: "og:description", content: "Configure seu nome, sua loja e seu PIN." },
    ],
  }),
  component: Perfil,
});

type Store = { id: string; nome: string; regiao: string };

function Perfil() {
  const { data: sessao } = useSessao();
  const { data: lojas } = useCatalogo<Store>("stores", "nome");
  const qc = useQueryClient();
  const salvarPin = useServerFn(definirPin);
  const [pin, setPin] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [storeId, setStoreId] = useState("");

  async function salvarPerfil() {
    if (!sessao) return;
    const valores: { nome?: string; store_id?: string; telefone?: string } = {};
    if (nome) valores.nome = nome;
    if (telefone) valores.telefone = telefone;
    if (storeId) valores.store_id = storeId;
    if (Object.keys(valores).length === 0) return;
    const { error } = await supabase.from("profiles").update(valores).eq("id", sessao.userId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Perfil atualizado.");
    qc.invalidateQueries({ queryKey: ["sessao"] });
  }

  async function gravarPin() {
    try {
      await salvarPin({ data: { pin } });
      setPin("");
      toast.success("PIN cadastrado. Na próxima vez, entre direto pelo PIN.");
      qc.invalidateQueries({ queryKey: ["sessao"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "PIN deve ter 4 ou 6 dígitos.");
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Meu perfil</h1>

      <Link
        to="/performance"
        className="card-grande flex items-center gap-3 p-4 transition-colors hover:bg-accent"
      >
        <Target className="size-6 text-primary" />
        <div>
          <p className="font-semibold">Metas e performance</p>
          <p className="text-xs text-muted-foreground">Veja quanto já fez, quanto falta e quanto vender por dia.</p>
        </div>
      </Link>

      <div className="card-grande space-y-3 p-4">
        <p className="text-sm text-muted-foreground">
          {sessao?.email} · {sessao?.papeis.join(", ") || "sem perfil definido"}
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="nome">Nome exibido no login</Label>
          <Input id="nome" placeholder={sessao?.nome} value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tel">Meu WhatsApp / telefone (sai na proposta do cliente)</Label>
          <Input
            id="tel"
            inputMode="tel"
            placeholder={sessao?.telefone ?? "(19) 99999-9999"}
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Loja</Label>
          <select
            className="h-11 w-full rounded-lg border bg-background px-3 text-sm"
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
          >
            <option value="">{sessao?.loja?.nome ?? "Selecione a loja"}</option>
            {lojas?.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome} — {l.regiao}
              </option>
            ))}
          </select>
        </div>
        <Button onClick={salvarPerfil}>Salvar</Button>
      </div>

      <div className="card-grande space-y-3 p-4">
        <h2 className="text-base font-semibold">PIN de acesso rápido</h2>
        <p className="text-xs text-muted-foreground">
          4 ou 6 dígitos. É guardado com criptografia e bloqueia após 5 tentativas incorretas.
          {sessao?.temPin ? " Você já tem um PIN cadastrado — salvar substitui o atual." : ""}
        </p>
        <Input
          inputMode="numeric"
          maxLength={6}
          placeholder="••••"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        />
        <Button onClick={gravarPin} disabled={pin.length !== 4 && pin.length !== 6}>
          Salvar PIN
        </Button>
      </div>
    </div>
  );
}
