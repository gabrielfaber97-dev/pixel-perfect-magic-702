import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Plus, X, Trophy, MessageCircle, Hand, ShieldQuestion, Loader2 } from "lucide-react";
import { compararComIA, type ComparacaoIA } from "@/lib/comparar.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/comparar")({
  head: () => ({
    meta: [
      { title: "Comparar aparelhos | Rocha Sales" },
      { name: "description", content: "Compare qualquer aparelho com inteligência artificial e veja como apresentar ao cliente." },
      { property: "og:title", content: "Comparar aparelhos | Rocha Sales" },
      { property: "og:description", content: "Comparativo por IA com pontos principais e sugestão de abordagem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Comparar,
});

const VALORIZA = ["Câmera", "Bateria", "Desempenho", "Tela", "Armazenamento", "Jogos", "Durabilidade"];

function Comparar() {
  const [nomes, setNomes] = useState<string[]>(["", ""]);
  const [valoriza, setValoriza] = useState<string[]>([]);
  const fn = useServerFn(compararComIA);
  const m = useMutation({
    mutationFn: (aparelhos: string[]) =>
      fn({ data: { aparelhos, ...(valoriza.length ? { perfil: valoriza.join(", ") } : {}) } }),
  });
  const r = m.data?.resultado ?? null;
  const validos = nomes.map((n) => n.trim()).filter((n) => n.length >= 2);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Comparar aparelhos</h1>
        <p className="text-sm text-muted-foreground">Digite qualquer modelo. A IA compara e sugere como apresentar ao cliente.</p>
      </div>

      <div className="card-grande space-y-4 p-4">
        {nomes.map((n, i) => (
          <div key={i} className="space-y-1.5">
            <Label>{i === 0 ? "Aparelho atual do cliente" : `Opção da loja ${nomes.length > 2 ? i : ""}`}</Label>
            <div className="flex gap-2">
              <Input
                className="h-11"
                placeholder={i === 0 ? "Ex.: iPhone 11 128GB" : "Ex.: Galaxy S25 256GB"}
                value={n}
                onChange={(e) => setNomes(nomes.map((x, j) => (j === i ? e.target.value : x)))}
              />
              {i >= 2 && (
                <Button variant="ghost" size="icon" onClick={() => setNomes(nomes.filter((_, j) => j !== i))}>
                  <X className="size-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
        {nomes.length < 4 && (
          <Button variant="outline" size="sm" onClick={() => setNomes([...nomes, ""])}>
            <Plus className="size-4" /> Adicionar outra opção
          </Button>
        )}
        <div className="space-y-1.5">
          <Label>O cliente valoriza (opcional)</Label>
          <div className="flex flex-wrap gap-2">
            {VALORIZA.map((v) => (
              <button
                key={v}
                onClick={() => setValoriza(valoriza.includes(v) ? valoriza.filter((x) => x !== v) : [...valoriza, v])}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium ${valoriza.includes(v) ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <Button className="h-12 w-full text-base" disabled={validos.length < 2 || m.isPending} onClick={() => m.mutate(validos)}>
          {m.isPending ? <><Loader2 className="size-5 animate-spin" /> Comparando…</> : <><Sparkles className="size-5" /> COMPARAR COM IA</>}
        </Button>
        {m.data?.erro && <p className="text-sm text-destructive">{m.data.erro}</p>}
        {m.isError && <p className="text-sm text-destructive">Não foi possível comparar agora. Tente de novo.</p>}
      </div>

      {m.isPending && <CarregandoIA />}
      {r && !m.isPending && <Resultado key={JSON.stringify(validos)} r={r} />}
    </div>
  );
}

const ETAPAS_IA = ["Identificando os aparelhos…", "Buscando especificações…", "Comparando ponto a ponto…", "Montando a abordagem de venda…"];

function CarregandoIA() {
  const [etapa, setEtapa] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setEtapa((e) => (e + 1) % ETAPAS_IA.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="card-grande anim-brilho flex flex-col items-center gap-4 p-8 text-center">
      <div className="relative">
        <Sparkles className="size-10 animate-pulse text-primary" />
      </div>
      <p key={etapa} className="anim-subir text-sm font-medium">{ETAPAS_IA[etapa]}</p>
      <div className="flex gap-1.5">
        {ETAPAS_IA.map((_, i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i <= etapa ? "w-8 bg-primary" : "w-3 bg-muted"}`} />
        ))}
      </div>
    </div>
  );
}

function Resultado({ r }: { r: ComparacaoIA }) {
  const destaques = r.pontos.filter((p) => p.destaque);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {r.aparelhos.map((a, i) => (
          <div key={i} className={`card-grande anim-subir p-4 ${i === 0 ? "" : "border-primary"}`} style={{ animationDelay: `${i * 120}ms` }}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{i === 0 ? "Atual do cliente" : "Opção da loja"}</p>
            <p className="font-bold">{a.nome}</p>
            <p className="text-xs text-muted-foreground">{a.ano}</p>
            <p className="mt-1 text-sm">{a.resumo}</p>
          </div>
        ))}
      </div>

      {destaques.length > 0 && (
        <div className="card-grande space-y-3 p-4">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Trophy className="size-5 text-primary" /> Principais pontos</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {destaques.map((p, pi) => (
              <div key={p.tema} className="anim-subir rounded-2xl bg-accent p-4 text-accent-foreground" style={{ animationDelay: `${400 + pi * 150}ms` }}>
                <p className="text-sm font-bold uppercase">{p.tema}</p>
                <div className="mt-2 space-y-1 text-sm">
                  {p.valores.map((v, i) => (
                    <p key={i} className={p.vencedor === i ? "anim-pop inline-block font-bold text-primary" : "opacity-80"} style={p.vencedor === i ? { animationDelay: `${700 + pi * 150}ms` } : undefined}>
                      {r.aparelhos[i]?.nome}: {v} {p.vencedor === i && "✓"}
                    </p>
                  ))}
                </div>
                <p className="mt-2 text-xs">{p.porque_importa}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {r.ganhos.length > 0 && (
        <div className="card-grande anim-subir p-4" style={{ animationDelay: "500ms" }}>
          <h2 className="text-lg font-bold">O que o cliente ganha na troca</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {r.ganhos.map((g, i) => (
              <li key={g} className="anim-subir" style={{ animationDelay: `${600 + i * 100}ms` }}>✓ {g}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="card-grande anim-subir space-y-4 p-4" style={{ animationDelay: "700ms" }}>
        <h2 className="flex items-center gap-2 text-lg font-bold"><MessageCircle className="size-5 text-primary" /> Como apresentar ao cliente</h2>
        <p className="rounded-2xl bg-secondary p-4 text-sm italic">"{r.abordagem.abertura}"</p>
        <ul className="space-y-1 text-sm">{r.abordagem.argumentos.map((a) => <li key={a}>• {a}</li>)}</ul>
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold"><Hand className="size-4" /> Mostre na mão</p>
          <ul className="mt-1 space-y-1 text-sm">{r.abordagem.demonstrar.map((a) => <li key={a}>• {a}</li>)}</ul>
        </div>
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold"><ShieldQuestion className="size-4" /> Se o cliente disser…</p>
          <div className="mt-1 space-y-2">
            {r.abordagem.objecoes.map((o) => (
              <div key={o.objecao} className="rounded-xl border p-3 text-sm">
                <p className="font-medium">"{o.objecao}"</p>
                <p className="text-muted-foreground">→ {o.resposta}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="rounded-2xl bg-primary p-4 text-sm font-medium text-primary-foreground">{r.abordagem.fechamento}</p>
      </div>

      <div className="card-grande anim-subir overflow-x-auto p-0" style={{ animationDelay: "850ms" }}>
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b bg-secondary/60">
              <th className="p-3 text-left text-xs uppercase text-muted-foreground">Comparação completa</th>
              {r.aparelhos.map((a, i) => <th key={i} className="p-3 text-left text-xs font-bold">{a.nome}</th>)}
            </tr>
          </thead>
          <tbody>
            {r.pontos.map((p) => (
              <tr key={p.tema} className="border-b last:border-0">
                <td className="p-3 text-xs text-muted-foreground">{p.tema}</td>
                {p.valores.map((v, i) => (
                  <td key={i} className={`p-3 ${p.vencedor === i ? "font-bold text-primary" : ""}`}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{r.aviso}</p>
    </>
  );
}
