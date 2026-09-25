import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Home,
  ClipboardList,
  Calculator,
  Scale,
  User,
  Smartphone,
  FileText,
  GraduationCap,
  BarChart3,
  Settings,
  LogOut,
  History,
  TrendingUp,
  Users,
  Target,
} from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { ehAdmin, ehGestao, useConfiguracoes, useSessao } from "@/lib/dados";
import { Button } from "@/components/ui/button";

const menuPrincipal = [
  { to: "/inicio", label: "Início", icon: Home },
  { to: "/atendimentos", label: "Atendimentos", icon: History },
  { to: "/clientes", label: "Clientes e lembretes", icon: User },
  { to: "/planos", label: "Planos", icon: FileText },
  { to: "/aparelhos", label: "Aparelhos", icon: Smartphone },
  { to: "/comparar", label: "Comparar", icon: Scale },
  { to: "/simular", label: "Simular", icon: Calculator },
  { to: "/treinamento", label: "Treinamento", icon: GraduationCap },
  { to: "/desempenho", label: "Meu desempenho", icon: TrendingUp },
  { to: "/performance", label: "Metas e performance", icon: Target },
];

const menuInferior = [
  { to: "/inicio", label: "Início", icon: Home },
  { to: "/atendimentos", label: "Atender", icon: ClipboardList },
  { to: "/simular", label: "Simular", icon: Calculator },
  { to: "/comparar", label: "Comparar", icon: Scale },
  { to: "/performance", label: "Metas", icon: Target },
  { to: "/perfil", label: "Perfil", icon: User },
];

function formatarData(valor: string | null) {
  if (!valor) return "não informada";
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return valor;
  return d.toLocaleDateString("pt-BR");
}

export function BaseAtiva() {
  const { data: config } = useConfiguracoes();
  return (
    <p className="text-[11px] leading-relaxed text-muted-foreground">
      Tabela de aparelhos: {formatarData(config?.bases.tabela_aparelhos ?? null)} · Mapa de ofertas:{" "}
      {formatarData(config?.bases.mapa_ofertas ?? null)} · Região: {config?.operacao.regiao ?? "—"}
    </p>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { data: sessao } = useSessao();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const itens = [
    ...menuPrincipal,
    ...(ehGestao(sessao?.papeis) ? [{ to: "/equipe", label: "Equipe da loja", icon: Users }] : []),
    ...(ehGestao(sessao?.papeis) ? [{ to: "/relatorios", label: "Relatórios", icon: BarChart3 }] : []),
    ...(ehAdmin(sessao?.papeis) ? [{ to: "/admin", label: "Administração", icon: Settings }] : []),
  ];

  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar px-4 py-6 text-sidebar-foreground md:flex">
        <div className="px-2">
          <p className="text-lg font-bold tracking-tight">ROCHA SALES</p>
          <p className="text-xs text-sidebar-foreground/70">Central do Consultor</p>
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {itens.map((item) => {
            const ativo = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  ativo
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 space-y-2 border-t border-sidebar-border pt-4">
          <Link
            to="/perfil"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent"
          >
            <User className="size-4" />
            {sessao?.nome ?? "Meu perfil"}
          </Link>
          <button
            onClick={sair}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent"
          >
            <LogOut className="size-4" />
            Trocar consultor
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-card/90 px-4 py-3 backdrop-blur md:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold md:hidden">ROCHA SALES</p>
              <div className="hidden md:block">
                <BaseAtiva />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
                {sessao?.loja?.regiao ?? "SP INTERIOR"}
              </span>
              <Button variant="ghost" size="icon" className="md:hidden" onClick={sair} aria-label="Trocar consultor">
                <LogOut className="size-4" />
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-10">{children}</main>

        <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t bg-card md:hidden">
          {menuInferior.map((item) => {
            const ativo = pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                  ativo ? "text-primary" : "text-muted-foreground",
                )}
              >
                <item.icon className="size-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
