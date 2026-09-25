import { precoParaPlano } from "@/lib/precos";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useConfiguracoes, useCatalogo } from "@/lib/dados";
import { ComparadorParcelamento } from "@/components/Parcelamento";
import { BaseAtiva } from "@/components/AppShell";
import { BuscaSelect } from "@/components/BuscaSelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { brl, SEM_INFORMACAO } from "@/lib/money";
import { CONFIG_PARCELAMENTO_FALLBACK } from "@/lib/parcelamento";

export const Route = createFileRoute("/_authenticated/simular")({
  head: () => ({
    meta: [
      { title: "Simular | Rocha Sales" },
      { name: "description", content: "Simule plano + aparelho e compare 10x, 12x e 21x com proteção de tela." },
      { property: "og:title", content: "Simular | Rocha Sales" },
      { property: "og:description", content: "Comparação de formas de pagamento do aparelho." },
    ],
  }),
  component: Simular,
});

type Device = {
  id: string;
  marca: string;
  modelo: string;
  memoria: string | null;
  preco_avulso: number | null;
  preco_com_plano: number | null;
  plano_referencia: string | null;
  precos_planos: Record<string, number> | null;
};
type Plan = { id: string; nome: string; preco: number | null; regiao: string | null; status: string };

function Simular() {
  const { data: config } = useConfiguracoes();
  const { data: aparelhos } = useCatalogo<Device>("devices", "marca");
  const { data: planos } = useCatalogo<Plan>("plans", "nome");
  const [deviceId, setDeviceId] = useState("");
  const [planId, setPlanId] = useState("");
  const [precoManual, setPrecoManual] = useState("");

  const opcoesAparelhos = useMemo(
    () =>
      (aparelhos ?? []).map((a) => ({
        value: a.id,
        label: `${a.marca} ${a.modelo}${a.memoria ? ` ${a.memoria}` : ""}`,
        hint: a.preco_avulso != null ? brl(Number(a.preco_avulso)) : undefined,
      })),
    [aparelhos],
  );
  const opcoesPlanos = useMemo(
    () =>
      (planos ?? []).map((p) => ({
        value: p.id,
        label: p.nome,
        hint: p.preco != null ? brl(Number(p.preco)) : undefined,
      })),
    [planos],
  );

  const aparelho = aparelhos?.find((a) => a.id === deviceId) ?? null;
  const plano = planos?.find((p) => p.id === planId) ?? null;
  const precoDoPlano = plano
    ? (precoParaPlano(aparelho?.precos_planos, plano.nome)?.preco ?? null)
    : (aparelho?.preco_com_plano ?? null);
  const precoBase = precoManual
    ? Number(precoManual.replace(",", "."))
    : plano
      ? precoDoPlano
      : (aparelho?.preco_com_plano ?? aparelho?.preco_avulso ?? null);

  const cfg = config?.parcelamento ?? CONFIG_PARCELAMENTO_FALLBACK;
  const economia =
    aparelho?.preco_avulso != null && precoDoPlano != null
      ? Number(aparelho.preco_avulso) - Number(precoDoPlano)
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Simular plano + aparelho</h1>
        <BaseAtiva />
      </div>

      <div className="card-grande grid gap-4 p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Aparelho</Label>
          <BuscaSelect
            placeholder="Buscar aparelho por nome…"
            placeholderBusca="Digite o nome do aparelho…"
            value={deviceId}
            onChange={setDeviceId}
            opcoes={opcoesAparelhos}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Plano</Label>
          <BuscaSelect
            placeholder="Buscar plano por nome…"
            placeholderBusca="Digite o nome do plano…"
            value={planId}
            onChange={setPlanId}
            opcoes={opcoesPlanos}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="preco">Preço do aparelho (opcional — sobrepõe a tabela)</Label>
          <Input
            id="preco"
            inputMode="decimal"
            placeholder="Ex.: 3000,00"
            value={precoManual}
            onChange={(e) => setPrecoManual(e.target.value)}
          />
        </div>
      </div>

      <div className="card-grande space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Info titulo="Preço avulso" valor={aparelho?.preco_avulso != null ? brl(Number(aparelho.preco_avulso)) : null} />
          <Info
            titulo="Preço com plano"
            valor={
              precoDoPlano != null
                ? brl(Number(precoDoPlano))
                : aparelho && plano
                  ? SEM_INFORMACAO
                  : null
            }
          />
          <Info titulo="Economia" valor={economia != null ? brl(economia) : null} />
        </div>
        <p className="text-xs text-muted-foreground">
          Plano utilizado: {plano?.nome ?? aparelho?.plano_referencia ?? "não informado"}
          {plano?.preco != null ? ` · mensalidade ${brl(Number(plano.preco))}` : ""}
        </p>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Formas de pagamento do aparelho</h2>
        {precoBase ? (
          <ComparadorParcelamento preco={precoBase} cfg={cfg} />
        ) : (
          <p className="rounded-2xl border border-dashed p-4 text-sm text-destructive">{SEM_INFORMACAO}</p>
        )}
      </div>
    </div>
  );
}

function Info({ titulo, valor }: { titulo: string; valor: string | null }) {
  return (
    <div className="rounded-xl bg-secondary p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</p>
      <p className="mt-1 text-base font-bold">{valor ?? "—"}</p>
    </div>
  );
}
