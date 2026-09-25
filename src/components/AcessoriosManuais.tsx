import { useState } from "react";
import { brl } from "@/lib/money";

type Item = { id: string; nome: string; preco: number };

const PELICULA_TPU: Item = { id: "pelicula-tpu", nome: "Película de TPU", preco: 89.99 };

export function AcessoriosManuais({ itens, onChange }: { itens: Item[]; onChange: (lista: Item[]) => void }) {
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");
  const temPelicula = itens.some((i) => i.id === PELICULA_TPU.id);
  const valor = Number(preco.replace(/\./g, "").replace(",", "."));
  const podeAdicionar = nome.trim().length > 0 && Number.isFinite(valor) && valor > 0;
  const outros = itens.filter((i) => i.id !== PELICULA_TPU.id);

  function adicionar() {
    if (!podeAdicionar) return;
    onChange([...itens, { id: `manual-${Date.now()}`, nome: nome.trim(), preco: Math.round(valor * 100) / 100 }]);
    setNome("");
    setPreco("");
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => onChange(temPelicula ? outros : [PELICULA_TPU, ...itens])}
        className={`w-full rounded-xl border-2 p-3 text-left text-sm font-semibold ${
          temPelicula ? "border-primary bg-primary/10 text-primary" : "border-border"
        }`}
      >
        {temPelicula ? "✓ " : "+ "}Película de TPU · {brl(PELICULA_TPU.preco)}
      </button>

      <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Nome do produto"
          className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
        />
        <input
          value={preco}
          onChange={(e) => setPreco(e.target.value)}
          inputMode="decimal"
          placeholder="Preço (R$)"
          className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
        />
        <button
          type="button"
          onClick={adicionar}
          disabled={!podeAdicionar}
          className="h-11 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          Adicionar
        </button>
      </div>

      {outros.length > 0 && (
        <ul className="space-y-1">
          {outros.map((i) => (
            <li key={i.id} className="flex items-center justify-between rounded-lg border p-2 text-sm">
              <span>
                {i.nome} · {brl(i.preco)}
              </span>
              <button
                type="button"
                onClick={() => onChange(itens.filter((x) => x.id !== i.id))}
                className="text-xs font-semibold text-destructive"
              >
                Remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
