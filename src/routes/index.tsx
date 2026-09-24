import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Delete, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { entrarComPin, listarConsultores } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rocha Sales | Central do Consultor" },
      {
        name: "description",
        content:
          "Central do Consultor Rocha Sales: ficha de atendimento, planos, aparelhos, simulação de parcelamento e Método A ROCHA em um só lugar.",
      },
      { property: "og:title", content: "Rocha Sales | Central do Consultor" },
      {
        property: "og:description",
        content: "Ferramenta interna de apoio ao atendimento, simulação e treinamento da operação Rocha Telecom.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const modo = "pin" as const;
  const [consultorId, setConsultorId] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [carregando, setCarregando] = useState(false);

  const buscarConsultores = useServerFn(listarConsultores);
  const entrar = useServerFn(entrarComPin);
  const semPin = useServerFn(entrarSemPin);

  async function entrarDireto(id: string) {
    setCarregando(true);
    try {
      const r = await semPin({ data: { consultorId: id } });
      if (!r.ok) return void toast.error(r.mensagem);
      const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: r.tokenHash });
      if (error) return void toast.error("Não foi possível abrir a sessão.");
      navigate({ to: "/inicio", replace: true });
    } finally {
      setCarregando(false);
    }
  }

  const { data: consultores, isLoading } = useQuery({
    queryKey: ["consultores-login"],
    queryFn: () => buscarConsultores(),
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/inicio", replace: true });
    });
  }, [navigate]);

  const selecionado = consultores?.find((c) => c.id === consultorId) ?? null;

  async function confirmarPin(valor: string) {
    if (!consultorId) return;
    setCarregando(true);
    try {
      const resultado = await entrar({ data: { consultorId, pin: valor } });
      if (!resultado.ok) {
        toast.error(resultado.mensagem);
        setPin("");
        return;
      }
      const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: resultado.tokenHash });
      if (error) {
        toast.error("Não foi possível abrir a sessão. Entre com e-mail e senha.");
        return;
      }
      navigate({ to: "/inicio", replace: true });
    } catch {
      toast.error("PIN deve ter 4 ou 6 dígitos.");
      setPin("");
    } finally {
      setCarregando(false);
    }
  }

  function digitar(d: string) {
    const proximo = (pin + d).slice(0, 6);
    setPin(proximo);
    if (proximo.length === 4 && selecionado) {
      void confirmarPin(proximo);
    }
  }

  return (
    <div className="flex min-h-screen flex-col surface-brand">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-10">
        <div className="text-center">
          <h1 className="text-3xl font-black tracking-tight">ROCHA SALES</h1>
          <p className="mt-1 text-sm opacity-80">Central do Consultor</p>
        </div>

        <div className="mt-8 flex-1 rounded-3xl bg-card p-5 text-card-foreground shadow-raised">
          {modo === "pin" ? (
            !selecionado ? (
              <>
                <h2 className="text-base font-semibold">QUEM ESTÁ ATENDENDO?</h2>
                <p className="mt-1 text-xs text-muted-foreground">Selecione seu nome para entrar com o PIN.</p>
                <div className="mt-4 space-y-2">
                  {isLoading && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" /> Carregando equipe…
                    </div>
                  )}
                  {consultores?.length === 0 && (
                    <p className="rounded-xl bg-secondary p-3 text-sm text-secondary-foreground">
                      Nenhum consultor cadastrado. Peça ao administrador para cadastrar seu acesso.
                    </p>
                  )}
                  {consultores?.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => (c.temPin ? setConsultorId(c.id) : void entrarDireto(c.id))}
                      className="flex w-full items-center justify-between rounded-2xl border bg-background px-4 py-4 text-left text-base font-semibold transition-colors hover:border-primary hover:bg-accent"
                    >
                      {c.nome}
                      {!c.temPin && <span className="text-[11px] font-normal text-muted-foreground">sem PIN</span>}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setConsultorId(null);
                    setPin("");
                  }}
                  className="text-xs font-medium text-primary"
                >
                  ← Trocar consultor
                </button>
                <h2 className="mt-3 text-base font-semibold">
                  Olá, {selecionado.nome.split(" ")[0]} — digite seu PIN
                </h2>
                <div className="mt-5 flex justify-center gap-3">
                  {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "size-4 rounded-full border-2",
                        pin.length > i ? "border-primary bg-primary" : "border-border",
                      )}
                    />
                  ))}
                </div>
                <div className="mx-auto mt-6 grid max-w-xs grid-cols-3 gap-2">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <Button key={d} variant="secondary" className="h-14 text-xl" onClick={() => digitar(d)}>
                      {d}
                    </Button>
                  ))}
                  <Button variant="ghost" className="h-14" onClick={() => setPin("")}>
                    limpar
                  </Button>
                  <Button variant="secondary" className="h-14 text-xl" onClick={() => digitar("0")}>
                    0
                  </Button>
                  <Button variant="ghost" className="h-14" onClick={() => setPin(pin.slice(0, -1))}>
                    <Delete className="size-5" />
                  </Button>
                </div>
                <Button
                  className="mt-5 h-12 w-full text-base"
                  disabled={carregando || (pin.length !== 4 && pin.length !== 6)}
                  onClick={() => void confirmarPin(pin)}
                >
                  {carregando ? <Loader2 className="size-4 animate-spin" /> : "ENTRAR"}
                </Button>
              </>
            )
          ) : (
            null
          )}

        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] opacity-80">
          <ShieldCheck className="size-3.5" /> PIN protegido por criptografia e bloqueio após tentativas incorretas.
        </p>
      </div>
    </div>
  );
}
