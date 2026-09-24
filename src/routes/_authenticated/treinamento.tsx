import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { GraduationCap } from "lucide-react";
import { useAtendimentos, useCriarAtendimento, useSessao } from "@/lib/dados";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/treinamento")({
  head: () => ({
    meta: [
      { title: "Treinamento | Rocha Sales" },
      { name: "description", content: "Simulações de atendimento para treinar o Método A ROCHA sem afetar as vendas reais." },
      { property: "og:title", content: "Treinamento | Rocha Sales" },
      { property: "og:description", content: "Pratique o atendimento completo em modo treinamento." },
    ],
  }),
  component: Treinamento,
});

const cenarios = [
  {
    titulo: "Cliente com Galaxy A54",
    descricao:
      "Está em operadora concorrente, quer câmera melhor e não quer parcela muito alta. Conduza até a comparação de 10x, 12x e 21x.",
  },
  {
    titulo: "Cliente só quer plano",
    descricao: "Veio pedir plano mais barato. Descubra o gasto atual e ofereça pacotes adicionais e internet.",
  },
  {
    titulo: "Cliente indeciso",
    descricao: "Gostou do aparelho mas disse que vai pensar. Registre a objeção e trabalhe o contorno.",
  },
];

function Treinamento() {
  const { data: sessao } = useSessao();
  const criar = useCriarAtendimento();
  const navigate = useNavigate();
  const { data: sessoes } = useAtendimentos({ treinamento: true, consultorId: sessao?.userId });

  async function iniciar() {
    if (!sessao) return;
    try {
      const id = await criar.mutateAsync({
        consultorId: sessao.userId,
        storeId: sessao.loja?.id ?? null,
        treinamento: true,
      });
      navigate({ to: "/atendimento/$id", params: { id } });
    } catch {
      toast.error("Não foi possível iniciar o treinamento.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">🎯 Treinamento</h1>
        <p className="text-sm text-muted-foreground">
          Simulações fictícias. Nada aqui entra nos relatórios de vendas reais.
        </p>
      </div>

      <div className="grid gap-3">
        {cenarios.map((c) => (
          <article key={c.titulo} className="card-grande p-4">
            <h2 className="text-base font-semibold">{c.titulo}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{c.descricao}</p>
          </article>
        ))}
      </div>

      <Button onClick={iniciar} disabled={criar.isPending} className="h-14 w-full text-base">
        <GraduationCap className="size-5" /> INICIAR SIMULAÇÃO
      </Button>

      {(sessoes ?? []).length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Minhas simulações</h2>
          {sessoes?.map((s) => {
            const faltando = [
              !s.cliente_nome && "nome do cliente",
              !s.motivo_visita && "motivo da visita",
              !s.plan_id && "plano",
              !s.device_id && "aparelho",
              !s.forma_pagamento && "forma de pagamento",
              !s.objecao && "objeção registrada",
            ].filter(Boolean) as string[];
            return (
              <Link
                key={s.id}
                to="/atendimento/$id"
                params={{ id: s.id }}
                className="card-grande block p-4 text-sm"
              >
                <p className="font-medium">
                  {new Date(s.created_at).toLocaleString("pt-BR")} · {s.status}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {faltando.length === 0 ? "Todas as etapas foram registradas." : `Ficou faltando: ${faltando.join(", ")}.`}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
