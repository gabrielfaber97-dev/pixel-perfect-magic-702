import type { Atendimento } from "@/lib/dados";
import { brl } from "@/lib/money";

function contar<T extends string>(lista: (T | null | undefined)[]) {
  const mapa = new Map<string, number>();
  for (const item of lista) {
    if (!item) continue;
    mapa.set(item, (mapa.get(item) ?? 0) + 1);
  }
  return [...mapa.entries()].sort((a, b) => b[1] - a[1]);
}

export function Indicadores({ atendimentos }: { atendimentos: Atendimento[] }) {
  const total = atendimentos.length;
  const propostas = atendimentos.filter((a) => a.status === "PROPOSTA").length;
  const vendas = atendimentos.filter((a) => a.status === "VENDA").length;
  const conversao = total > 0 ? Math.round((vendas / total) * 100) : 0;
  const comPlano = atendimentos.filter((a) => a.plan_id).length;
  const comAparelho = atendimentos.filter((a) => a.device_id).length;
  const comInternet = atendimentos.filter((a) => a.internet_plan_id).length;
  const comSeguro = atendimentos.filter((a) => a.seguro_total_valor != null).length;
  const comAcessorios = atendimentos.filter((a) => (a.acessorios ?? []).length > 0).length;
  const parcelas = contar(atendimentos.map((a) => (a.forma_pagamento ? `${a.forma_pagamento}x` : null)));
  const protecoes = contar(
    atendimentos.map((a) => (a.protecao_valor ? `Proteção ${brl(Number(a.protecao_valor))}` : null)),
  );
  const vendasFechadas = atendimentos.filter((a) => a.status === "VENDA" && a.total_produtos != null);
  const ticket =
    vendasFechadas.length > 0
      ? vendasFechadas.reduce((s, a) => s + Number(a.total_produtos ?? 0), 0) / vendasFechadas.length
      : null;
  const objecoes = contar(atendimentos.map((a) => a.objecao));
  const motivos = contar(atendimentos.map((a) => a.motivo_nao_fechamento));
  const rochaEtapas = [
    ["Abordagem", "abordagem:"],
    ["Fidelização", "fidelizar:"],
  ] as const;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cartao rotulo="Atendimentos" valor={String(total)} />
        <Cartao rotulo="Propostas" valor={String(propostas)} />
        <Cartao rotulo="Vendas registradas" valor={String(vendas)} />
        <Cartao rotulo="Conversão" valor={`${conversao}%`} />
        <Cartao rotulo="Com plano" valor={String(comPlano)} />
        <Cartao rotulo="Com smartphone" valor={String(comAparelho)} />
        <Cartao rotulo="Com internet" valor={String(comInternet)} />
        <Cartao rotulo="Com seguro" valor={String(comSeguro)} />
        <Cartao rotulo="Com acessórios" valor={String(comAcessorios)} />
        <Cartao rotulo="Ticket médio" valor={ticket != null ? brl(ticket) : "—"} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Bloco titulo="Parcelamentos utilizados" itens={parcelas} />
        <Bloco titulo="Proteções de tela" itens={protecoes} />
        <Bloco titulo="Objeções" itens={objecoes} />
        <Bloco titulo="Motivos de não fechamento" itens={motivos} />
        <Bloco
          titulo="Método A ROCHA registrado"
          itens={rochaEtapas.map(([rotulo, prefixo]) => [
            rotulo,
            atendimentos.filter((a) =>
              Object.entries(a.rocha ?? {}).some(([k, v]) => k.startsWith(prefixo) && v === true),
            ).length,
          ])}
        />
      </div>
    </div>
  );
}

function Cartao({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="card-grande p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="mt-1 text-2xl font-black text-primary">{valor}</p>
    </div>
  );
}

function Bloco({ titulo, itens }: { titulo: string; itens: [string, number][] }) {
  return (
    <div className="card-grande p-4">
      <h2 className="text-sm font-semibold">{titulo}</h2>
      {itens.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">Sem registros.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-sm">
          {itens.map(([rotulo, qtd]) => (
            <li key={rotulo} className="flex justify-between">
              <span className="text-muted-foreground">{rotulo}</span>
              <span className="font-semibold">{qtd}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
