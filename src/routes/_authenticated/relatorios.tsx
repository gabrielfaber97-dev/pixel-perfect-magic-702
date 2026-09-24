import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useAtendimentos, useCatalogo } from "@/lib/dados";
import { Indicadores } from "@/components/Indicadores";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios | Rocha Sales" },
      { name: "description", content: "Dashboard gerencial com indicadores por consultor e período." },
      { property: "og:title", content: "Relatórios | Rocha Sales" },
      { property: "og:description", content: "Acompanhe a equipe, conversão e uso do Método A ROCHA." },
    ],
  }),
  component: Relatorios,
});

type Perfil = { id: string; nome: string };

function Relatorios() {
  const { data: lista } = useAtendimentos({ treinamento: false });
  const { data: equipe } = useCatalogo<Perfil>("profiles", "nome");
  const [consultor, setConsultor] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");

  const filtrados = (lista ?? []).filter((a) => {
    if (consultor && a.consultor_id !== consultor) return false;
    if (de && new Date(a.created_at) < new Date(de)) return false;
    if (ate && new Date(a.created_at) > new Date(`${ate}T23:59:59`)) return false;
    return true;
  });

  const nomePor = new Map((equipe ?? []).map((p) => [p.id, p.nome]));

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-2xl font-bold">Relatórios</h1>

      <div className="card-grande grid gap-3 p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Consultor</Label>
          <select
            className="h-11 w-full rounded-lg border bg-background px-3 text-sm"
            value={consultor}
            onChange={(e) => setConsultor(e.target.value)}
          >
            <option value="">Toda a equipe</option>
            {equipe?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>De</Label>
          <Input type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Até</Label>
          <Input type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
        </div>
      </div>

      <Indicadores atendimentos={filtrados} />

      <div className="card-grande p-4">
        <h2 className="text-sm font-semibold">Fichas do período ({filtrados.length})</h2>
        <div className="mt-2 divide-y">
          {filtrados.slice(0, 100).map((a) => (
            <Link
              key={a.id}
              to="/atendimento/$id"
              params={{ id: a.id }}
              className="flex items-center justify-between gap-3 py-2 text-sm"
            >
              <span className="truncate">
                {nomePor.get(a.consultor_id) ?? "Consultor"} · {a.cliente_nome || "sem nome"}
              </span>
              <span className="whitespace-nowrap text-xs text-muted-foreground">
                {new Date(a.created_at).toLocaleDateString("pt-BR")} · {a.status}
              </span>
            </Link>
          ))}
          {filtrados.length === 0 && <p className="py-2 text-xs text-muted-foreground">Nenhuma ficha no período.</p>}
        </div>
      </div>
    </div>
  );
}
