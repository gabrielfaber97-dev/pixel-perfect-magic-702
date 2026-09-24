import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { useCatalogo, useConfiguracoes } from "@/lib/dados";
import { Input } from "@/components/ui/input";
import { brl, SEM_INFORMACAO } from "@/lib/money";
import { BaseAtiva } from "@/components/AppShell";
import { ComparadorParcelamento } from "@/components/Parcelamento";
import { CONFIG_PARCELAMENTO_FALLBACK } from "@/lib/parcelamento";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/aparelhos")({
  head: () => ({
    meta: [
      { title: "Aparelhos | Rocha Sales" },
      { name: "description", content: "Consulta de aparelhos, preço avulso, preço com plano e formas de pagamento." },
      { property: "og:title", content: "Aparelhos | Rocha Sales" },
      { property: "og:description", content: "Tabela de aparelhos da operação com simulação de parcelamento." },
    ],
  }),
  component: Aparelhos,
});

type Device = {
  id: string;
  marca: string;
  modelo: string;
  memoria: string | null;
  cor: string | null;
  sku: string | null;
  preco_avulso: number | null;
  preco_com_plano: number | null;
  plano_referencia: string | null;
  ativo: boolean;
};

function Aparelhos() {
  const { data: aparelhos, isLoading } = useCatalogo<Device>("devices", "marca");
  const { data: config } = useConfiguracoes();
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const cfg = config?.parcelamento ?? CONFIG_PARCELAMENTO_FALLBACK;

  const lista = (aparelhos ?? [])
    .filter((d) => d.ativo)
    .filter((d) => `${d.marca} ${d.modelo} ${d.memoria ?? ""}`.toLowerCase().includes(busca.toLowerCase()));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Aparelhos</h1>
        <BaseAtiva />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Buscar aparelho" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {!isLoading && lista.length === 0 && (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-destructive">{SEM_INFORMACAO}</p>
      )}

      <div className="grid gap-3">
        {lista.map((d) => {
          const economia =
            d.preco_avulso != null && d.preco_com_plano != null
              ? Number(d.preco_avulso) - Number(d.preco_com_plano)
              : null;
          const preco = d.preco_com_plano ?? d.preco_avulso;
          return (
            <article key={d.id} className="card-grande p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">
                    {d.marca} {d.modelo}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {[d.memoria, d.cor, d.sku].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-primary">{preco != null ? brl(Number(preco)) : "—"}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {d.preco_com_plano != null ? "com plano" : "avulso"}
                  </p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <Campo rotulo="Avulso" valor={d.preco_avulso != null ? brl(Number(d.preco_avulso)) : null} />
                <Campo rotulo="Com plano" valor={d.preco_com_plano != null ? brl(Number(d.preco_com_plano)) : null} />
                <Campo rotulo="Economia" valor={economia != null ? brl(economia) : null} />
                <Campo rotulo="Plano" valor={d.plano_referencia} />
              </dl>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setAberto(aberto === d.id ? null : d.id)}
              >
                {aberto === d.id ? "Ocultar" : "Formas de pagamento"}
              </Button>
              {aberto === d.id && (
                <div className="mt-3">
                  {preco != null ? (
                    <ComparadorParcelamento preco={Number(preco)} cfg={cfg} />
                  ) : (
                    <p className="text-sm text-destructive">{SEM_INFORMACAO}</p>
                  )}
                </div>
              )}
            </article>
          );
        })}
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
