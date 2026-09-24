import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { useCatalogo, useConfiguracoes } from "@/lib/dados";
import { Input } from "@/components/ui/input";
import { brl, SEM_INFORMACAO } from "@/lib/money";
import { BaseAtiva } from "@/components/AppShell";

export const Route = createFileRoute("/_authenticated/planos")({
  head: () => ({
    meta: [
      { title: "Planos | Rocha Sales" },
      { name: "description", content: "Consulta de planos e ofertas vigentes por região da operação." },
      { property: "og:title", content: "Planos | Rocha Sales" },
      { property: "og:description", content: "Planos, franquia, bônus, benefícios e fidelização." },
    ],
  }),
  component: Planos,
});

type Plan = {
  id: string;
  nome: string;
  categoria: string | null;
  regiao: string | null;
  uf: string | null;
  ddd: string | null;
  movimentacao: string | null;
  fidelizacao: string | null;
  preco: number | null;
  preco_nao_fidelizado: number | null;
  preco_gross_migra: number | null;
  preco_portabilidade: number | null;
  gb: string | null;
  bonus: string | null;
  beneficios: string | null;
  redes_sociais: string | null;
  ligacoes: string | null;
  sms: string | null;
  roaming: string | null;
  pacote_internacional: string | null;
  status: string;
};

function Planos() {
  const { data: planos, isLoading } = useCatalogo<Plan>("plans", "nome");
  const { data: config } = useConfiguracoes();
  const [busca, setBusca] = useState("");
  const regiao = config?.operacao.regiao ?? "SP INTERIOR";

  const lista = (planos ?? [])
    .filter((p) => p.status === "ATIVO")
    .filter((p) => `${p.nome} ${p.categoria ?? ""}`.toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Planos</h1>
        <BaseAtiva />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar plano" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {!isLoading && lista.length === 0 && (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-destructive">
          {planos && planos.length > 0 ? `OFERTA NÃO ENCONTRADA PARA ESTA REGIÃO (${regiao}).` : SEM_INFORMACAO}
        </p>
      )}

      <div className="grid gap-3">
        {lista.map((p) => (
          <article key={p.id} className="card-grande p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">{p.nome}</h2>
                <p className="text-xs text-muted-foreground">
                  {[p.categoria, p.movimentacao, p.fidelizacao, p.regiao ?? p.uf].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
              <p className="whitespace-nowrap text-lg font-black text-primary">
                {p.preco != null ? brl(Number(p.preco)) : "—"}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <Preco rotulo="Gross / Migra" valor={p.preco_gross_migra ?? p.preco} />
              <Preco rotulo="Portabilidade" valor={p.preco_portabilidade} />
              <Preco rotulo="Não fidelizado" valor={p.preco_nao_fidelizado} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <Campo rotulo="Franquia" valor={p.gb} />
              <Campo rotulo="Bônus" valor={p.bonus} />
              <Campo rotulo="Redes sociais" valor={p.redes_sociais} />
              <Campo rotulo="Ligações" valor={p.ligacoes} />
              <Campo rotulo="SMS" valor={p.sms} />
              <Campo rotulo="Roaming" valor={p.roaming} />
              <Campo rotulo="Internacional" valor={p.pacote_internacional} />
              <Campo rotulo="DDD" valor={p.ddd} />
            </dl>
            {p.beneficios && <p className="mt-3 rounded-xl bg-secondary p-3 text-xs">{p.beneficios}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{rotulo}</dt>
      <dd className="font-medium">{valor || "—"}</dd>
    </div>
  );
}

function Preco({ rotulo, valor }: { rotulo: string; valor: number | null }) {
  return (
    <div className="rounded-xl bg-secondary p-2">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="font-bold text-primary">{valor != null ? brl(Number(valor)) : "—"}</p>
    </div>
  );
}
