import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { lembretesPendentes } from "@/lib/followup";
import {
  BellRing,
  Calculator,
  FileText,
  Flame,
  GraduationCap,
  Scale,
  Smartphone,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { ehGestao, useAtendimentos, useCriarAtendimento, useSessao } from "@/lib/dados";
import { BaseAtiva } from "@/components/AppShell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => ({
    meta: [
      { title: "Início | Rocha Sales" },
      { name: "description", content: "Atalhos do consultor: iniciar atendimento, planos, aparelhos e simulação." },
      { property: "og:title", content: "Início | Rocha Sales" },
      { property: "og:description", content: "Atalhos rápidos da Central do Consultor." },
    ],
  }),
  component: Inicio,
});

const atalhos = [
  { to: "/aparelhos", label: "Aparelhos", icon: Smartphone },
  { to: "/planos", label: "Planos", icon: FileText },
  { to: "/comparar", label: "Comparar", icon: Scale },
  { to: "/simular", label: "Simular", icon: Calculator },
  { to: "/treinamento", label: "Treinamento", icon: GraduationCap },
  { to: "/desempenho", label: "Meu desempenho", icon: TrendingUp },
];

function Inicio() {
  const { data: sessao } = useSessao();
  const navigate = useNavigate();
  const criar = useCriarAtendimento();
  const { data: atendimentos } = useAtendimentos({ treinamento: false, consultorId: sessao?.userId });

  const emAberto = atendimentos?.find((a) => a.status === "EM ATENDIMENTO");
  const lembretes = lembretesPendentes(atendimentos);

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
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Olá, {sessao?.nome.split(" ")[0] ?? "consultor"} 👋</h1>
        <p className="text-sm text-muted-foreground">
          {sessao?.loja?.nome ?? "Loja não definida"} · {sessao?.loja?.regiao ?? "SP INTERIOR"}
        </p>
      </div>

      <Button onClick={iniciar} disabled={criar.isPending} className="h-20 w-full rounded-2xl text-lg font-bold">
        <Flame className="size-6" /> INICIAR ATENDIMENTO
      </Button>

      {ehGestao(sessao?.papeis) && (
        <Link to="/equipe" className="card-grande flex items-center gap-3 border-primary p-4 text-sm font-semibold">
          <Users className="size-5 text-primary" />
          Cadastrar consultores de vendas da loja
        </Link>
      )}

      {lembretes.length > 0 && (
        <Link to="/clientes" className="card-grande flex items-center gap-3 border-primary p-4 text-sm font-semibold">
          <BellRing className="size-5 text-primary" />
          Você tem {lembretes.length} cliente{lembretes.length > 1 ? "s" : ""} para mandar WhatsApp hoje
        </Link>
      )}

      {emAberto && (
        <Link
          to="/atendimento/$id"
          params={{ id: emAberto.id }}
          className="card-grande flex items-center gap-3 p-4 text-sm font-medium"
        >
          <Zap className="size-5 text-primary" />
          Continuar atendimento em aberto
          {emAberto.cliente_nome ? ` — ${emAberto.cliente_nome}` : ""}
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {atalhos.map((a) => (
          <Link key={a.to} to={a.to} className="card-grande flex flex-col gap-3 p-4 hover:shadow-raised">
            <a.icon className="size-6 text-primary" />
            <span className="text-sm font-semibold">{a.label}</span>
          </Link>
        ))}
      </div>

      <div className="card-grande p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Base comercial em uso</p>
        <div className="mt-2">
          <BaseAtiva />
        </div>
      </div>
    </div>
  );
}
