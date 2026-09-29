import { useState } from "react";
import { Info } from "lucide-react";
import { brlFromCents } from "@/lib/money";
import { calcularOpcoes, textoExplicacao, type ConfigParcelamento } from "@/lib/parcelamento";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  preco: number | null | undefined;
  cfg: ConfigParcelamento;
  parcelasSelecionadas?: number | null;
  onSelecionar?: (parcelas: number, protecao: number, total: number) => void;
};

const PELICULA_CENTS = 8999;

export function ComparadorParcelamento({ preco, cfg, parcelasSelecionadas, onSelecionar }: Props) {
  const [mostrarExplicacao, setMostrarExplicacao] = useState(false);
  const opcoes = calcularOpcoes(preco, cfg).map((o) => {
    const totalCents = o.totalCents + PELICULA_CENTS;
    return { ...o, totalCents, parcelaCents: Math.round(totalCents / o.parcelas) };
  });

  if (opcoes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">
        Informe o preço do aparelho para comparar as formas de pagamento.
      </div>
    );
  }

  const base = opcoes[0]!;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {opcoes.map((o) => {
          const ativo = parcelasSelecionadas === o.parcelas;
          return (
            <button
              key={o.parcelas}
              type="button"
              onClick={() => onSelecionar?.(o.parcelas, o.protecaoCents / 100, o.totalCents / 100)}
              className={cn(
                "card-grande p-4 text-left transition-all",
                onSelecionar && "hover:-translate-y-0.5 hover:shadow-raised",
                ativo && "border-primary ring-2 ring-primary",
              )}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{o.rotulo}</p>
              <p className="mt-2 text-2xl font-black text-primary">{brlFromCents(o.parcelaCents)}</p>
              <p className="text-xs text-muted-foreground">por mês em {o.parcelas}x</p>
              <dl className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Aparelho</dt>
                  <dd>{brlFromCents(o.precoAparelhoCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Proteção de tela</dt>
                  <dd>{brlFromCents(o.protecaoCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Película de TPU</dt>
                  <dd>{brlFromCents(PELICULA_CENTS)}</dd>
                </div>
                <div className="flex justify-between border-t pt-1 font-semibold">
                  <dt>Valor total</dt>
                  <dd>{brlFromCents(o.totalCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Diferença para {base.parcelas}x</dt>
                  <dd className={o.diferencaCents > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}>
                    {o.diferencaCents > 0 ? `+ ${brlFromCents(o.diferencaCents)}` : "—"}
                  </dd>
                </div>
              </dl>
              {o.protecaoIncluida && (
                <p className="mt-2 rounded-lg bg-secondary px-2 py-1 text-[11px] text-secondary-foreground">
                  Proteção de tela incluída nesta condição
                </p>
              )}
            </button>
          );
        })}
      </div>

      <Button variant="outline" size="sm" onClick={() => setMostrarExplicacao(!mostrarExplicacao)}>
        <Info className="size-4" /> Como explicar ao cliente?
      </Button>
      {mostrarExplicacao && (
        <p className="rounded-2xl bg-accent p-4 text-sm leading-relaxed text-accent-foreground">
          {textoExplicacao(cfg)}
        </p>
      )}
    </div>
  );
}
