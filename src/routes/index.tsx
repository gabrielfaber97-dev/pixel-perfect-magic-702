import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useState } from "react";
import { Delete, Eye, EyeOff, Loader2, ShieldCheck, Store } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { entrarComPin, entrarSemPin, listarConsultores } from "@/lib/auth.functions";
import { criarLoja, entrarLoja } from "@/lib/lojas.functions";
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

const CHAVE_LOJA = "rocha-loja";
type LojaSalva = { token: string; nome: string };

function Login() {
  const [loja, setLoja] = useState<LojaSalva | null>(null);
  const [pronto, setPronto] = useState(false);
  const [modoAdmin, setModoAdmin] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const v = localStorage.getItem(CHAVE_LOJA);
      if (v) setLoja(JSON.parse(v) as LojaSalva);
    } catch {
      /* ignore */
    }
    setPronto(true);
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/inicio", replace: true });
    });
  }, [navigate]);

  function salvarLoja(l: LojaSalva | null) {
    if (l) localStorage.setItem(CHAVE_LOJA, JSON.stringify(l));
    else localStorage.removeItem(CHAVE_LOJA);
    setLoja(l);
  }

  return (
    <div className="flex min-h-screen flex-col surface-brand">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-10">
        <div className="text-center">
          <h1 className="text-3xl font-black tracking-tight">ROCHA SALES</h1>
          <p className="mt-1 text-sm opacity-80">{loja ? loja.nome : "Central do Consultor"}</p>
        </div>

        <div className="mt-8 flex-1 rounded-3xl bg-card p-5 text-card-foreground shadow-raised">
          {!pronto ? null : modoAdmin ? (
            <>
              <AcessoAdmin />
              <button
                onClick={() => setModoAdmin(false)}
                className="mt-6 w-full text-center text-xs font-medium text-muted-foreground underline"
              >
                ← Voltar para entrada da loja
              </button>
            </>
          ) : loja ? (
            <>
              <EscolherConsultor token={loja.token} />
              <button
                onClick={() => salvarLoja(null)}
                className="mt-6 w-full text-center text-xs font-medium text-muted-foreground underline"
              >
                Sair da loja neste aparelho
              </button>
            </>
          ) : (
            <AcessoLoja onEntrou={salvarLoja} onAdmin={() => setModoAdmin(true)} />
          )}
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] opacity-80">
          <ShieldCheck className="size-3.5" /> PIN protegido por criptografia e bloqueio após tentativas incorretas.
        </p>
      </div>
    </div>
  );
}

function AcessoLoja({ onEntrou, onAdmin }: { onEntrou: (l: LojaSalva) => void; onAdmin: () => void }) {
  const [criando, setCriando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const entrar = useServerFn(entrarLoja);
  const criar = useServerFn(criarLoja);
  const [f, setF] = useState({
    codigo: "",
    senha: "",
    convite: "",
    nome: "",
    cidade: "",
    ddd: "",
    gerenteNome: "",
    gerentePin: "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    try {
      const r = criando
        ? await criar({
            data: {
              convite: f.convite,
              nome: f.nome,
              codigo: f.codigo,
              cidade: f.cidade,
              ddd: f.ddd,
              senha: f.senha,
              gerenteNome: f.gerenteNome,
              gerentePin: f.gerentePin,
            },
          })
        : await entrar({ data: { codigo: f.codigo, senha: f.senha } });
      if (!r.ok) return void toast.error(r.mensagem);
      if (criando) toast.success("Loja criada! Entre com o gerente para cadastrar a equipe.");
      onEntrou({ token: r.token, nome: r.nome });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      toast.error(msg.includes("PIN") ? "PIN deve ter 4 ou 6 dígitos." : msg.includes("Senha") ? "Senha deve ter ao menos 6 caracteres." : "Confira os campos preenchidos.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="flex items-center gap-2">
        <Store className="size-5 text-primary" />
        <h2 className="text-base font-semibold">{criando ? "CRIAR LOGIN DA LOJA" : "ENTRAR NA LOJA"}</h2>
      </div>
      {criando && (
        <>
          <Campo label="Código de convite" value={f.convite} onChange={set("convite")} placeholder="Fornecido pelo administrador" />
          <Campo label="Nome da loja" value={f.nome} onChange={set("nome")} placeholder="Ex.: Rocha Telecom - Campinas" />
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <Campo label="Cidade" value={f.cidade} onChange={set("cidade")} />
            </div>
            <Campo label="DDD" value={f.ddd} onChange={set("ddd")} inputMode="numeric" />
          </div>
        </>
      )}
      <Campo label="Código da loja" value={f.codigo} onChange={set("codigo")} placeholder="Ex.: LJ001" />
      <Campo label="Senha da loja" type="password" value={f.senha} onChange={set("senha")} />
      {criando && (
        <>
          <p className="pt-2 text-xs font-semibold uppercase text-muted-foreground">Gerente da loja</p>
          <Campo label="Nome do gerente" value={f.gerenteNome} onChange={set("gerenteNome")} />
          <Campo label="PIN do gerente (4 ou 6 dígitos)" type="password" inputMode="numeric" value={f.gerentePin} onChange={set("gerentePin")} />
        </>
      )}
      <Button type="submit" className="h-12 w-full text-base" disabled={carregando}>
        {carregando ? <Loader2 className="size-4 animate-spin" /> : criando ? "CRIAR LOJA" : "ENTRAR"}
      </Button>
      <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setCriando(!criando)}>
        {criando ? "Já tenho login da loja" : "Criar login da loja"}
      </Button>
      <button type="button" onClick={onAdmin} className="w-full pt-2 text-center text-xs text-muted-foreground underline">
        Acesso administrador
      </button>
    </form>
  );
}

function AcessoAdmin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error) return void toast.error("E-mail ou senha incorretos.");
      navigate({ to: "/inicio", replace: true });
    } finally {
      setCarregando(false);
    }
  }

  return (
    <form onSubmit={entrar} className="space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-primary" />
        <h2 className="text-base font-semibold">ACESSO ADMINISTRADOR</h2>
      </div>
      <Campo label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" />
      <Campo label="Senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} />
      <Button type="submit" className="h-12 w-full text-base" disabled={carregando}>
        {carregando ? <Loader2 className="size-4 animate-spin" /> : "ENTRAR"}
      </Button>
    </form>
  );
}

function Campo({ label, ...props }: { label: string } & React.ComponentProps<typeof Input>) {
  const id = useId();
  const [mostrar, setMostrar] = useState(false);
  const isPassword = props.type === "password";
  const type = isPassword ? (mostrar ? "text" : "password") : props.type;
  const { type: _omit, ...rest } = props;
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <div className="relative">
        <Input id={id} className="h-11 pr-10" type={type} {...rest} />
        {isPassword && (
          <button
            type="button"
            onClick={() => setMostrar(!mostrar)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}
            tabIndex={-1}
          >
            {mostrar ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

function EscolherConsultor({ token }: { token: string | null }) {
  const navigate = useNavigate();
  const [consultorId, setConsultorId] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [carregando, setCarregando] = useState(false);

  const buscarConsultores = useServerFn(listarConsultores);
  const entrar = useServerFn(entrarComPin);
  const semPin = useServerFn(entrarSemPin);

  const { data: consultores, isLoading } = useQuery({
    queryKey: ["consultores-login", token],
    queryFn: () => buscarConsultores({ data: { token } }),
  });

  async function entrarDireto(id: string) {
    setCarregando(true);
    try {
      const r = await semPin({ data: { consultorId: id, token } });
      if (!r.ok) return void toast.error(r.mensagem);
      const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: r.tokenHash });
      if (error) return void toast.error("Não foi possível abrir a sessão.");
      navigate({ to: "/inicio", replace: true });
    } finally {
      setCarregando(false);
    }
  }

  const selecionado = consultores?.find((c) => c.id === consultorId) ?? null;

  async function confirmarPin(valor: string) {
    if (!consultorId) return;
    setCarregando(true);
    try {
      const resultado = await entrar({ data: { consultorId, pin: valor, token } });
      if (!resultado.ok) {
        toast.error(resultado.mensagem);
        setPin("");
        return;
      }
      const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: resultado.tokenHash });
      if (error) return void toast.error("Não foi possível abrir a sessão.");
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
    if (proximo.length === 4 && selecionado) void confirmarPin(proximo);
  }

  if (!selecionado)
    return (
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
              Nenhum consultor cadastrado. Peça ao gerente da loja para cadastrar seu acesso.
            </p>
          )}
          {consultores?.map((c) => (
            <button
              key={c.id}
              disabled={carregando}
              onClick={() => (c.temPin ? setConsultorId(c.id) : void entrarDireto(c.id))}
              className="flex w-full items-center justify-between rounded-2xl border bg-background px-4 py-4 text-left text-base font-semibold transition-colors hover:border-primary hover:bg-accent"
            >
              {c.nome}
              {!c.temPin && <span className="text-[11px] font-normal text-muted-foreground">sem PIN</span>}
            </button>
          ))}
        </div>
      </>
    );

  return (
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
      <h2 className="mt-3 text-base font-semibold">Olá, {selecionado.nome.split(" ")[0]} — digite seu PIN</h2>
      <div className="mt-5 flex justify-center gap-3">
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <span
            key={i}
            className={cn("size-4 rounded-full border-2", pin.length > i ? "border-primary bg-primary" : "border-border")}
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
  );
}
