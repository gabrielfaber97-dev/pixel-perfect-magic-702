import { createFileRoute } from "@tanstack/react-router";
import { useAtendimentos, useSessao } from "@/lib/dados";
import { Indicadores } from "@/components/Indicadores";

export const Route = createFileRoute("/_authenticated/desempenho")({
  head: () => ({
    meta: [
      { title: "Meu desempenho | Rocha Sales" },
      { name: "description", content: "Indicadores do consultor: atendimentos, vendas, conversão e parcelamentos." },
      { property: "og:title", content: "Meu desempenho | Rocha Sales" },
      { property: "og:description", content: "Acompanhe seus números registrados no sistema." },
    ],
  }),
  component: Desempenho,
});

function Desempenho() {
  const { data: sessao } = useSessao();
  const { data: lista } = useAtendimentos({ treinamento: false, consultorId: sessao?.userId });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">Meu desempenho</h1>
      <Indicadores atendimentos={lista ?? []} />
    </div>
  );
}
