import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Flame } from "lucide-react";
import { toast } from "sonner";
import { useAtendimentos, useCriarAtendimento, useSessao, ehGestao } from "@/lib/dados";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/atendimentos")({
  head: () => ({
    meta: [
      { title: "Atendimentos | Rocha Sales" },
      { name: "description", content: "Histórico de fichas de atendimento do consultor e da equipe." },
      { property: "og:title", content: "Atendimentos | Rocha Sales" },
      { property: "og:description", content: "Fichas digitais de atendimento registradas." },
    ],
  }),
  component: Atendimentos,
});

const cores: Record<string, string> = {
  "EM ATENDIMENTO": "bg-warning text-warning-foreground",
  PROPOSTA: "bg-accent text-accent-foreground",
  VENDA: "bg-success text-success-foreground",
  RETORNO: "bg-secondary text-secondary-foreground",
  "NÃO FECHOU": "bg-destructive text-destructive-foreground",
  CANCELADO: "bg-muted text-muted-foreground",
};

function Atendimentos() {
  const { data: sessao } = useSessao();
  const gestao = ehGestao(sessao?.papeis);
  const { data: lista } = useAtendimentos({
    treinamento: false,
    ...(gestao ? {} : { consultorId: sessao?.userId }),
  });
  const criar = useCriarAtendimento();
  const navigate = useNavigate();

  async function iniciar() {
    if (!sessao) return;
    try {
      const id = await criar.mutateAsync({ consultorId: sessao.userId, storeId: sessao.loja?.id ?? null });
      navigate({ to: "/atendimento/$id", params: { id } });
    } catch {
      toast.error("Não foi possível iniciar o atendimento.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Atendimentos</h1>
        <Button onClick={iniciar} disabled={criar.isPending}>
          <Flame className="size-4" /> Novo
        </Button>
      </div>

      {(lista ?? []).length === 0 && (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
          Nenhum atendimento registrado ainda.
        </p>
      )}

      <div className="grid gap-3">
        {lista?.map((a) => (
          <Link
            key={a.id}
            to="/atendimento/$id"
            params={{ id: a.id }}
            className="card-grande flex items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">{a.cliente_nome || "Cliente sem nome"}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(a.created_at).toLocaleString("pt-BR")}
                {a.total_produtos != null ? ` · produtos ${brl(Number(a.total_produtos))}` : ""}
                {a.total_plano != null ? ` · TIM ${brl(Number(a.total_plano))}/mês` : ""}
              </p>
            </div>
            <span
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${cores[a.status] ?? "bg-secondary"}`}
            >
              {a.status}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
