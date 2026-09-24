import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Info } from "lucide-react";
import { useCatalogo } from "@/lib/dados";
import { Button } from "@/components/ui/button";
import { SEM_INFORMACAO } from "@/lib/money";

export const Route = createFileRoute("/_authenticated/comparar")({
  head: () => ({
    meta: [
      { title: "Comparar aparelhos | Rocha Sales" },
      { name: "description", content: "Compare o aparelho do cliente com aparelhos da loja usando especificações cadastradas." },
      { property: "og:title", content: "Comparar aparelhos | Rocha Sales" },
      { property: "og:description", content: "Comparativo técnico para mostrar o ganho na troca." },
    ],
  }),
  component: Comparar,
});

type Spec = Record<string, string | number | boolean | null> & { id: string; marca: string; modelo: string };

const campos: { chave: string; rotulo: string }[] = [
  { chave: "ano", rotulo: "Ano" },
  { chave: "tela", rotulo: "Tela" },
  { chave: "tipo_tela", rotulo: "Tecnologia da tela" },
  { chave: "taxa_atualizacao", rotulo: "Hz" },
  { chave: "processador", rotulo: "Processador" },
  { chave: "ram", rotulo: "RAM" },
  { chave: "armazenamento", rotulo: "Armazenamento" },
  { chave: "camera_principal", rotulo: "Câmera principal" },
  { chave: "ultrawide", rotulo: "Ultra-wide" },
  { chave: "teleobjetiva", rotulo: "Zoom" },
  { chave: "camera_frontal", rotulo: "Selfie" },
  { chave: "video", rotulo: "Vídeo" },
  { chave: "bateria", rotulo: "Bateria" },
  { chave: "carregamento", rotulo: "Carregamento" },
  { chave: "carregamento_sem_fio", rotulo: "Carregamento sem fio" },
  { chave: "rede_5g", rotulo: "5G" },
  { chave: "nfc", rotulo: "NFC" },
  { chave: "esim", rotulo: "eSIM" },
  { chave: "resistencia_agua", rotulo: "Resistência à água" },
  { chave: "sistema", rotulo: "Sistema" },
  { chave: "recursos", rotulo: "Recursos" },
];

function valorTexto(v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  return String(v);
}

function Comparar() {
  const { data: specs, isLoading } = useCatalogo<Spec>("device_specs", "marca");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [mostrarTexto, setMostrarTexto] = useState(false);

  const escolhidos = (specs ?? []).filter((s) => selecionados.includes(s.id));

  function alternar(id: string) {
    setSelecionados((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : atual.length >= 4 ? atual : [...atual, id],
    );
  }

  const diferencas =
    escolhidos.length >= 2
      ? campos
          .map((c) => ({
            rotulo: c.rotulo,
            de: valorTexto(escolhidos[0]![c.chave]),
            para: valorTexto(escolhidos[1]![c.chave]),
          }))
          .filter((d) => d.de !== d.para && (d.de !== "—" || d.para !== "—"))
      : [];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Comparar aparelhos</h1>
        <p className="text-sm text-muted-foreground">
          Selecione de 2 a 4 aparelhos. As comparações usam somente especificações cadastradas.
        </p>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
      {!isLoading && (specs ?? []).length === 0 && (
        <p className="rounded-2xl border border-dashed p-4 text-sm text-destructive">
          Nenhuma especificação cadastrada. O administrador pode cadastrá-las em Administração › Especificações.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {specs?.map((s) => (
          <button
            key={s.id}
            onClick={() => alternar(s.id)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
              selecionados.includes(s.id) ? "border-primary bg-primary text-primary-foreground" : "bg-card"
            }`}
          >
            {s.marca} {s.modelo} {s["memoria"] ? String(s["memoria"]) : ""}
          </button>
        ))}
      </div>

      {escolhidos.length >= 2 ? (
        <>
          <div className="card-grande overflow-x-auto p-0">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b bg-secondary/60">
                  <th className="p-3 text-left text-xs uppercase tracking-wide text-muted-foreground">Especificação</th>
                  {escolhidos.map((s) => (
                    <th key={s.id} className="p-3 text-left text-xs font-bold">
                      {s.marca} {s.modelo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {campos.map((c) => (
                  <tr key={c.chave} className="border-b last:border-0">
                    <td className="p-3 text-xs text-muted-foreground">{c.rotulo}</td>
                    {escolhidos.map((s) => (
                      <td key={s.id} className="p-3">
                        {valorTexto(s[c.chave])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-grande p-4">
            <h2 className="text-base font-semibold">
              O que o cliente ganha na troca: {escolhidos[0]!.modelo} → {escolhidos[1]!.modelo}
            </h2>
            {diferencas.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{SEM_INFORMACAO}</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {diferencas.map((d) => (
                  <li key={d.rotulo}>
                    <span className="font-medium">{d.rotulo}:</span> {d.de} → {d.para}
                  </li>
                ))}
              </ul>
            )}
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setMostrarTexto(!mostrarTexto)}>
              <Info className="size-4" /> Como explicar ao cliente
            </Button>
            {mostrarTexto && diferencas.length > 0 && (
              <p className="mt-3 rounded-2xl bg-accent p-4 text-sm leading-relaxed text-accent-foreground">
                Trocando o {escolhidos[0]!.modelo} pelo {escolhidos[1]!.modelo}, o cliente passa a ter{" "}
                {diferencas
                  .slice(0, 5)
                  .map((d) => `${d.rotulo.toLowerCase()} de ${d.para} (hoje ${d.de})`)
                  .join(", ")}
                .
              </p>
            )}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Selecione pelo menos dois aparelhos para comparar.</p>
      )}
    </div>
  );
}
