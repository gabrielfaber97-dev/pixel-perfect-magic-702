import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { BellRing, CalendarHeart, MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAtendimentos, useSessao, ehGestao, type Atendimento } from "@/lib/dados";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CONTATOS_NAO_FECHOU,
  contatosDe,
  dataContato,
  dataRenovacao,
  linkWhatsapp,
  proximoContato,
} from "@/lib/followup";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes e lembretes | Rocha Sales" },
      { name: "description", content: "Lembretes de WhatsApp para quem não fechou e lista de clientes para contato no próximo ano." },
      { property: "og:title", content: "Clientes e lembretes | Rocha Sales" },
      { property: "og:description", content: "Retorne aos clientes no momento certo pelo WhatsApp." },
    ],
  }),
  component: Clientes,
});

function Clientes() {
  const { data: sessao } = useSessao();
  const gestao = ehGestao(sessao?.papeis);
  const { data: lista } = useAtendimentos({
    treinamento: false,
    ...(gestao ? {} : { consultorId: sessao?.userId }),
  });
  const [aba, setAba] = useState<"lembretes" | "clientes">("lembretes");
  const [busca, setBusca] = useState("");
  const qc = useQueryClient();

  const naoFechou = (lista ?? []).filter((a) => a.status === "NÃO FECHOU");
  const vendas = (lista ?? [])
    .filter((a) => a.status === "VENDA")
    .filter((a) => {
      const t = busca.toLowerCase();
      return !t || (a.cliente_nome ?? "").toLowerCase().includes(t) || (a.telefone ?? "").includes(t);
    })
    .sort((a, b) => dataRenovacao(a).getTime() - dataRenovacao(b).getTime());

  const pendentes = naoFechou
    .map((a) => ({ a, prox: proximoContato(a) }))
    .filter((x) => x.prox)
    .sort((x, y) => x.prox!.data.getTime() - y.prox!.data.getTime());

  async function marcar(a: Atendimento, chave: string) {
    const novo = { ...contatosDe(a), [chave]: new Date().toISOString() };
    const { error } = await supabase
      .from("attendances")
      .update({ contatos_whatsapp: novo } as never)
      .eq("id", a.id);
    if (error) { toast.error("Não foi possível registrar o contato."); return; }
    toast.success("Contato registrado.");
    qc.invalidateQueries({ queryKey: ["atendimentos"] });
  }

  function enviar(a: Atendimento, chave: string, texto: string) {
    const url = linkWhatsapp(a.telefone, texto);
    if (!url) { toast.error("Cliente sem telefone cadastrado."); return; }
    window.open(url, "_blank");
    void marcar(a, chave);
  }

  const primeiroNome = (a: Atendimento) => (a.cliente_nome ?? "").split(" ")[0] || "tudo bem";
  const consultor = sessao?.nome.split(" ")[0] ?? "";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">Clientes</h1>

      <div className="grid grid-cols-2 gap-2">
        <Button variant={aba === "lembretes" ? "default" : "outline"} onClick={() => setAba("lembretes")}>
          <BellRing className="size-4" /> Lembretes ({pendentes.filter((p) => p.prox!.vencido).length})
        </Button>
        <Button variant={aba === "clientes" ? "default" : "outline"} onClick={() => setAba("clientes")}>
          <CalendarHeart className="size-4" /> Clientes ({(lista ?? []).filter((a) => a.status === "VENDA").length})
        </Button>
      </div>

      {aba === "lembretes" && (
        <div className="grid gap-3">
          {pendentes.length === 0 && (
            <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
              Nenhum retorno pendente. Clientes que não fecharam aparecem aqui 1, 2 e 3 dias depois.
            </p>
          )}
          {pendentes.map(({ a, prox }) => {
            const feitos = contatosDe(a);
            const texto = `Olá ${primeiroNome(a)}! Aqui é ${consultor} da Rocha Telecom / TIM. Passando para saber se ficou alguma dúvida sobre a oferta que conversamos. Posso te ajudar a fechar?`;
            return (
              <div key={a.id} className={cn("card-grande space-y-3 p-4", prox!.vencido && "border-primary")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.cliente_nome || "Cliente sem nome"}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.telefone || "sem telefone"} · {a.motivo_nao_fechamento || "motivo não informado"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold",
                      prox!.vencido ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
                    )}
                  >
                    {prox!.vencido ? "Mandar hoje" : prox!.data.toLocaleDateString("pt-BR")}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {CONTATOS_NAO_FECHOU.map((c) => (
                    <span
                      key={c.chave}
                      className={cn(
                        "rounded-full border px-2 py-0.5",
                        feitos[c.chave] ? "bg-success text-success-foreground" : "text-muted-foreground",
                      )}
                    >
                      {c.rotulo} {feitos[c.chave] ? "✓" : `· ${dataContato(a, c.dias).toLocaleDateString("pt-BR")}`}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button className="flex-1" onClick={() => enviar(a, prox!.chave, texto)}>
                    <MessageCircle className="size-4" /> Mandar {prox!.rotulo.split(" ")[0]} WhatsApp
                  </Button>
                  <Button variant="ghost" asChild>
                    <Link to="/atendimento/$id" params={{ id: a.id }}>
                      Ver ficha
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {aba === "clientes" && (
        <div className="space-y-3">
          <Input placeholder="Buscar por nome ou telefone" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {vendas.length === 0 && (
            <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
              Nenhum cliente com venda fechada ainda.
            </p>
          )}
          {vendas.map((a) => {
            const renov = dataRenovacao(a);
            const chegou = renov <= new Date();
            const texto = `Olá ${primeiroNome(a)}! Aqui é ${consultor} da Rocha Telecom / TIM. Faz um ano que você está com a gente! Temos novidades de aparelhos e planos para você. Posso te mostrar?`;
            return (
              <div key={a.id} className="card-grande flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{a.cliente_nome || "Cliente sem nome"}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.telefone || "sem telefone"} · compra em{" "}
                    {new Date(a.finalizado_em ?? a.created_at).toLocaleDateString("pt-BR")} · contato em{" "}
                    {renov.toLocaleDateString("pt-BR")}
                    {contatosDe(a)["anual"] ? " · mensagem enviada ✓" : ""}
                  </p>
                </div>
                <Button variant={chegou ? "default" : "outline"} onClick={() => enviar(a, "anual", texto)}>
                  <MessageCircle className="size-4" /> WhatsApp
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
