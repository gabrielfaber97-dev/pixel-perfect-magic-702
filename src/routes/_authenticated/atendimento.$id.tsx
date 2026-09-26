import { precoParaPlano } from "@/lib/precos";
import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AcessoriosManuais } from "@/components/AcessoriosManuais";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, Printer } from "lucide-react";
import {
  useAtendimento,
  useAtualizarAtendimento,
  useCatalogo,
  useConfiguracoes,
  type Atendimento,
} from "@/lib/dados";
import { ComparadorParcelamento } from "@/components/Parcelamento";
import { BuscaSelect } from "@/components/BuscaSelect";
import { BaseAtiva } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { brl, SEM_INFORMACAO } from "@/lib/money";
import { CONFIG_PARCELAMENTO_FALLBACK } from "@/lib/parcelamento";
import { cn } from "@/lib/utils";
import { gerarPropostaPdf } from "@/lib/proposta-pdf";

export const Route = createFileRoute("/_authenticated/atendimento/$id")({
  head: () => ({
    meta: [
      { title: "Ficha de atendimento | Rocha Sales" },
      { name: "description", content: "Ficha digital guiada pelo Método A ROCHA, com plano, aparelho, seguro e proposta." },
      { property: "og:title", content: "Ficha de atendimento | Rocha Sales" },
      { property: "og:description", content: "Atendimento guiado do início ao fechamento." },
    ],
  }),
  component: Ficha,
});

const etapas = [
  { chave: "A1", letra: "A", titulo: "Abordagem positiva" },
  { chave: "R", letra: "R", titulo: "Relacione-se" },
  { chave: "FICHA", letra: "✎", titulo: "Ficha" },
  { chave: "O", letra: "O", titulo: "Oferta envolvente" },
  { chave: "C", letra: "C", titulo: "Contorno de objeções" },
  { chave: "H", letra: "H", titulo: "Fechamento" },
  { chave: "A2", letra: "A", titulo: "Atitude para fidelizar" },
] as const;

const checklistAbordagem = [
  "Cumprimentei o cliente com simpatia",
  "Me apresentei pelo nome",
  "Perguntei como posso ajudar",
  "Criei um clima positivo",
];
const checklistFidelizar = [
  "Cliente entendeu o plano?",
  "Entendeu preço?",
  "Entendeu parcelamento?",
  "Entendeu proteção?",
  "Entendeu fidelização?",
  "Benefícios foram explicados?",
  "Dúvidas foram respondidas?",
];
const motivosVisita = ["APARELHO", "PLANO", "APARELHO + PLANO", "INTERNET", "ACESSÓRIOS", "OUTRO"];
const valoriza = ["Câmera", "Bateria", "Tela", "Desempenho", "Armazenamento", "Jogos", "Trabalho", "Redes sociais", "Preço"];
const movimentacoes = ["NOVA LINHA", "PORTABILIDADE", "MIGRAÇÃO", "TROCA", "UPGRADE", "BASE", "REFIDELIZAÇÃO"];
const objecoes = ["Preço", "Parcela", "Mensalidade", "Aparelho caro", "Fidelização", "Concorrência", "Vai pensar", "Não precisa trocar", "Outro"];
const motivosNaoFechou = ["Preço", "Parcela", "Plano", "Concorrente", "Sem limite", "Sem estoque", "Vai pensar", "Não gostou aparelho", "Outro"];

type Item = { id: string; nome: string; preco: number };

function Ficha() {
  const { id } = useParams({ from: "/_authenticated/atendimento/$id" });
  const navigate = useNavigate();
  const { data: ficha, isLoading } = useAtendimento(id);
  const atualizar = useAtualizarAtendimento(id);
  const { data: config } = useConfiguracoes();
  const cfg = config?.parcelamento ?? CONFIG_PARCELAMENTO_FALLBACK;

  const { data: planos } = useCatalogo<{ id: string; nome: string; preco: number | null; regiao: string | null; fidelizacao: string | null; gb: string | null; beneficios: string | null; status: string }>("plans", "nome");
  const { data: aparelhos } = useCatalogo<{ id: string; marca: string; modelo: string; memoria: string | null; preco_avulso: number | null; preco_com_plano: number | null; precos_planos: Record<string, number> | null }>("devices", "marca");
  const { data: servicos } = useCatalogo<{ id: string; nome: string; preco: number | null; ativo: boolean }>("services", "nome");

  const [etapa, setEtapa] = useState(0);
  const [parabens, setParabens] = useState(false);

  const salvar = (patch: Record<string, unknown>) => atualizar.mutate(patch);

  const plano = planos?.find((p) => p.id === ficha?.plan_id) ?? null;
  const aparelho = aparelhos?.find((d) => d.id === ficha?.device_id) ?? null;

  const totais = useMemo(() => {
    const servicosSel = (ficha?.servicos ?? []) as Item[];
    const acessoriosSel = (ficha?.acessorios ?? []) as Item[];
    const totalA = Number(plano?.preco ?? 0);
    const totalB = servicosSel.reduce((s, i) => s + Number(i.preco ?? 0), 0);
    const totalC = 0;
    const totalF = acessoriosSel.reduce((s, i) => s + Number(i.preco ?? 0), 0);
    const precoAparelho = Number(ficha?.preco_aparelho ?? 0);
    const protecao = Number(ficha?.protecao_valor ?? 0);
    const seguro = Number(ficha?.seguro_total_valor ?? 0);
    return {
      totalA,
      totalB,
      totalC,
      totalF,
      totalPlano: totalA + totalB,
      totalProdutos: precoAparelho + protecao + seguro + totalF,
    };
  }, [ficha, plano]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [etapa]);

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando ficha…</p>;
  if (!ficha) return <p className="text-sm text-destructive">Ficha não encontrada.</p>;

  const precoAparelhoBase = ficha.preco_aparelho ?? (plano ? precoParaPlano(aparelho?.precos_planos, plano.nome)?.preco : undefined) ?? aparelho?.preco_com_plano ?? aparelho?.preco_avulso ?? null;

  function alternarItem(campo: "servicos" | "acessorios", item: Item) {
    const atuais = (ficha![campo] ?? []) as Item[];
    const existe = atuais.some((i) => i.id === item.id);
    salvar({ [campo]: existe ? atuais.filter((i) => i.id !== item.id) : [...atuais, item] });
  }

  function marcarChecklist(grupo: string, texto: string, valor: boolean) {
    salvar({ rocha: { ...(ficha!.rocha ?? {}), [`${grupo}:${texto}`]: valor } });
  }

  function finalizar(status: string, extra: Record<string, unknown> = {}) {
    salvar({
      ...extra,
      status,
      total_plano: totais.totalPlano,
      total_produtos: totais.totalProdutos,
      finalizado_em: status === "EM ATENDIMENTO" ? null : new Date().toISOString(),
    });
    if (status === "VENDA") {
      setParabens(true);
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      return;
    }
    if (status === "NÃO FECHOU") {
      toast.success("Cliente salvo. Vamos te lembrar de mandar WhatsApp em 1, 2 e 3 dias.");
      navigate({ to: "/clientes" });
      return;
    }
    toast.success(`Atendimento marcado como ${status}.`);
    if (status !== "EM ATENDIMENTO") navigate({ to: "/atendimentos" });
  }

  function baixarProposta(paraCliente = false) {
    const f = ficha!;
    gerarPropostaPdf({
      cliente: f.cliente_nome ?? "",
      plano: plano?.nome ?? null,
      valorPlano: totais.totalA,
      pacotes: ((f.servicos ?? []) as Item[]).map((i) => ({ nome: i.nome, preco: Number(i.preco ?? 0) })),
      aparelho: aparelho ? `${aparelho.marca} ${aparelho.modelo}${aparelho.memoria ? " " + aparelho.memoria : ""}` : null,
      precoAparelho: Number(f.preco_aparelho ?? 0),
      parcelas: f.forma_pagamento ?? null,
      protecao: Number(f.protecao_valor ?? 0),
      seguro: f.seguro_total_valor != null ? Number(f.seguro_total_valor) : null,
      acessorios: ((f.acessorios ?? []) as Item[]).map((i) => ({ nome: i.nome, preco: Number(i.preco ?? 0) })),
      totalProdutos: totais.totalProdutos,
      totalMensal: totais.totalPlano,
      paraCliente,
    }).catch(() => toast.error("Não foi possível gerar o PDF."));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">
            {ficha.treinamento ? "Treinamento — " : ""}
            {ficha.cliente_nome || "Novo atendimento"}
          </h1>
          <p className="text-xs text-muted-foreground">
            {new Date(ficha.created_at).toLocaleString("pt-BR")} · {ficha.status}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => baixarProposta(false)}>
          <Printer className="size-4" /> PDF (vendedor)
        </Button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {etapas.map((e, i) => (
          <button
            key={e.chave}
            onClick={() => setEtapa(i)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition-colors",
              i === etapa ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
            )}
          >
            <span className="grid size-5 place-items-center rounded-full bg-background/30 text-[11px]">{e.letra}</span>
            {e.titulo}
          </button>
        ))}
      </div>

      {etapa === 0 && (
        <Secao titulo="Abordagem positiva" descricao="Crie clima positivo e faça o cliente se sentir à vontade.">
          {checklistAbordagem.map((item) => (
            <ItemCheck
              key={item}
              texto={item}
              marcado={Boolean(ficha.rocha?.[`abordagem:${item}`])}
              onMudar={(v) => marcarChecklist("abordagem", item, v)}
            />
          ))}
        </Secao>
      )}

      {etapa === 1 && (
        <>
          <Secao titulo="Descoberta do cliente">
            <div className="grid gap-3 sm:grid-cols-2">
              <CampoTexto rotulo="Nome do cliente" valor={ficha.cliente_nome} onSalvar={(v) => salvar({ cliente_nome: v })} />
              <CampoTexto rotulo="Telefone" valor={ficha.telefone} onSalvar={(v) => salvar({ telefone: v })} />
              <CampoTexto rotulo="CEP" valor={ficha.cep} onSalvar={(v) => salvar({ cep: v })} />
              <CampoTexto rotulo="Operadora atual" valor={ficha.operadora_atual} onSalvar={(v) => salvar({ operadora_atual: v })} />
              <CampoTexto
                rotulo="Gasto atual (R$)"
                valor={ficha.gasto_atual != null ? String(ficha.gasto_atual) : ""}
                onSalvar={(v) => salvar({ gasto_atual: v ? Number(v.replace(",", ".")) : null })}
              />
              <CampoTexto
                rotulo="Quantidade de linhas"
                valor={ficha.qtd_linhas != null ? String(ficha.qtd_linhas) : ""}
                onSalvar={(v) => salvar({ qtd_linhas: v ? Number(v) : null })}
              />
            </div>
          </Secao>

          <Secao titulo="O que trouxe o cliente à loja?">
            <div className="flex flex-wrap gap-2">
              {motivosVisita.map((m) => (
                <Pilula key={m} ativo={ficha.motivo_visita === m} onClick={() => salvar({ motivo_visita: m })}>
                  {m}
                </Pilula>
              ))}
            </div>
          </Secao>

          <Secao titulo="Aparelho atual do cliente">
            <div className="grid gap-3 sm:grid-cols-3">
              <CampoTexto rotulo="Marca" valor={ficha.aparelho_atual_marca} onSalvar={(v) => salvar({ aparelho_atual_marca: v })} />
              <CampoTexto rotulo="Modelo" valor={ficha.aparelho_atual_modelo} onSalvar={(v) => salvar({ aparelho_atual_modelo: v })} />
              <CampoTexto rotulo="Memória" valor={ficha.aparelho_atual_memoria} onSalvar={(v) => salvar({ aparelho_atual_memoria: v })} />
            </div>
          </Secao>

          <Secao titulo="O que ele mais valoriza?">
            <div className="flex flex-wrap gap-2">
              {valoriza.map((v) => {
                const ativo = (ficha.valoriza ?? []).includes(v);
                return (
                  <Pilula
                    key={v}
                    ativo={ativo}
                    onClick={() =>
                      salvar({
                        valoriza: ativo ? (ficha.valoriza ?? []).filter((x) => x !== v) : [...(ficha.valoriza ?? []), v],
                      })
                    }
                  >
                    {v}
                  </Pilula>
                );
              })}
            </div>
          </Secao>
        </>
      )}

      {etapa === 2 && (
        <>
          <Secao titulo="A) Plano celular">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Plano</Label>
                <BuscaSelect
                  placeholder="Buscar plano por nome…"
                  placeholderBusca="Digite o nome do plano…"
                  value={ficha.plan_id ?? ""}
                  onChange={(v) => salvar({ plan_id: v || null })}
                  opcoes={(planos ?? [])
                    .filter((p) => p.status === "ATIVO")
                    .map((p) => ({
                      value: p.id,
                      label: p.nome,
                      hint: p.preco != null ? brl(Number(p.preco)) : undefined,
                    }))}
                />
              </div>
              <Selecao
                rotulo="Tipo de movimentação"
                valor={ficha.plan_movimentacao ?? ""}
                onMudar={(v) => salvar({ plan_movimentacao: v || null })}
                opcoes={movimentacoes.map((m) => ({ valor: m, texto: m }))}
              />
              {plano && (
                <p className="rounded-xl bg-secondary p-3 text-xs">
                  {[plano.gb, plano.fidelizacao, plano.beneficios].filter(Boolean).join(" · ") || SEM_INFORMACAO}
                </p>
              )}
              <Total rotulo="TOTAL A" valor={totais.totalA} />
            </div>
          </Secao>

          <Secao titulo="B) Pacotes adicionais">
            <div className="flex flex-wrap gap-2">
              {(servicos ?? [])
                .filter((s) => s.ativo)
                .map((s) => (
                  <Pilula
                    key={s.id}
                    ativo={(ficha.servicos ?? []).some((i) => i.id === s.id)}
                    onClick={() => alternarItem("servicos", { id: s.id, nome: s.nome, preco: Number(s.preco ?? 0) })}
                  >
                    {s.nome} {s.preco != null ? `· ${brl(Number(s.preco))}` : ""}
                  </Pilula>
                ))}
              {(servicos ?? []).length === 0 && <p className="text-xs text-muted-foreground">{SEM_INFORMACAO}</p>}
            </div>
            <Total rotulo="TOTAL B" valor={totais.totalB} />
            <Total rotulo="TOTAL PLANO TIM (A+B)" valor={totais.totalPlano} destaque />
          </Secao>

          <Secao titulo="D) Smartphone">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Aparelho</Label>
                <BuscaSelect
                  placeholder="Buscar aparelho por nome…"
                  placeholderBusca="Digite o nome do aparelho…"
                  value={ficha.device_id ?? ""}
                  onChange={(v) => {
                    const d = aparelhos?.find((x) => x.id === v);
                    salvar({
                      device_id: v || null,
                      preco_aparelho: d ? ((plano ? precoParaPlano(d.precos_planos, plano.nome)?.preco : undefined) ?? d.preco_com_plano ?? d.preco_avulso ?? null) : null,
                    });
                  }}
                  opcoes={(aparelhos ?? []).map((d) => ({
                    value: d.id,
                    label: `${d.marca} ${d.modelo}${d.memoria ? ` ${d.memoria}` : ""}`,
                    hint: d.preco_avulso != null ? brl(Number(d.preco_avulso)) : undefined,
                  }))}
                />
              </div>
              <CampoTexto
                rotulo="Preço do aparelho (R$)"
                valor={ficha.preco_aparelho != null ? String(ficha.preco_aparelho) : ""}
                onSalvar={(v) => salvar({ preco_aparelho: v ? Number(v.replace(",", ".")) : null })}
              />
              <div>
                <p className="mb-2 text-sm font-semibold">Formas de pagamento</p>
                {precoAparelhoBase ? (
                  <ComparadorParcelamento
                    preco={Number(precoAparelhoBase)}
                    cfg={cfg}
                    parcelasSelecionadas={ficha.forma_pagamento}
                    onSelecionar={(parcelas, protecao) =>
                      salvar({ forma_pagamento: parcelas, protecao_valor: protecao })
                    }
                  />
                ) : (
                  <p className="text-sm text-destructive">{SEM_INFORMACAO}</p>
                )}
              </div>
            </div>
          </Secao>

          <Secao titulo="E) Seguro">
            {ficha.forma_pagamento && Number(ficha.protecao_valor ?? 0) > 0 ? (
              <p className="rounded-xl bg-success p-3 text-xs font-medium text-success-foreground">
                PROTEÇÃO DE TELA INCLUÍDA NA CONDIÇÃO DE PARCELAMENTO ({ficha.forma_pagamento}x ·{" "}
                {brl(Number(ficha.protecao_valor))}) — não cobrar novamente.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Nenhuma proteção de tela incluída na condição de parcelamento selecionada.
              </p>
            )}
            <div className="mt-3 space-y-2">
              <p className="text-sm font-semibold">Seguro Total — roubo / furto / quebra</p>
              <p className="text-xs text-muted-foreground">
                O valor não fica no sistema: consulte na Pitzi e registre o valor informado.
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!config?.operacao.pitzi_url}
                  onClick={() => window.open(config!.operacao.pitzi_url, "_blank", "noopener")}
                >
                  <ExternalLink className="size-4" /> Consultar Pitzi
                </Button>
                <div className="w-40">
                  <CampoTexto
                    rotulo="Valor consultado (R$)"
                    valor={ficha.seguro_total_valor != null ? String(ficha.seguro_total_valor) : ""}
                    onSalvar={(v) =>
                      salvar({
                        seguro_total_valor: v ? Number(v.replace(",", ".")) : null,
                        seguro_total_consultado_em: v ? new Date().toISOString() : null,
                      })
                    }
                  />
                </div>
              </div>
              {!config?.operacao.pitzi_url && (
                <p className="text-[11px] text-muted-foreground">
                  O administrador ainda não cadastrou o endereço da consulta Pitzi.
                </p>
              )}
              {ficha.seguro_total_consultado_em && (
                <p className="text-[11px] text-muted-foreground">
                  Consultado em {new Date(ficha.seguro_total_consultado_em).toLocaleString("pt-BR")}
                </p>
              )}
            </div>
          </Secao>

          <Secao titulo="F) Acessórios">
            <AcessoriosManuais
              itens={(ficha.acessorios ?? []) as Item[]}
              onChange={(lista) => salvar({ acessorios: lista })}
            />
            <Total rotulo="TOTAL F" valor={totais.totalF} />
          </Secao>
        </>
      )}

      {etapa === 3 && <ResumoOferta ficha={ficha} totais={totais} plano={plano?.nome ?? null} aparelho={aparelho ? `${aparelho.marca} ${aparelho.modelo}` : null} />}

      {etapa === 4 && (
        <>
          <Secao titulo="Qual foi a objeção?">
            <div className="flex flex-wrap gap-2">
              {objecoes.map((o) => (
                <Pilula key={o} ativo={ficha.objecao === o} onClick={() => salvar({ objecao: o })}>
                  {o}
                </Pilula>
              ))}
            </div>
          </Secao>
          {(ficha.objecao === "Preço" || ficha.objecao === "Parcela" || ficha.objecao === "Aparelho caro") && (
            <Secao titulo="Compare as condições com o cliente">
              {precoAparelhoBase ? (
                <ComparadorParcelamento
                  preco={Number(precoAparelhoBase)}
                  cfg={cfg}
                  parcelasSelecionadas={ficha.forma_pagamento}
                  onSelecionar={(parcelas, protecao) => salvar({ forma_pagamento: parcelas, protecao_valor: protecao })}
                />
              ) : (
                <p className="text-sm text-destructive">{SEM_INFORMACAO}</p>
              )}
            </Secao>
          )}
        </>
      )}

      {etapa === 5 && (
        <>
          <ResumoOferta ficha={ficha} totais={totais} plano={plano?.nome ?? null} aparelho={aparelho ? `${aparelho.marca} ${aparelho.modelo}` : null} />
          <Button className="w-full" size="lg" onClick={() => baixarProposta(true)}>
            <Printer className="size-5" /> GERAR PDF DA PROPOSTA PARA O CLIENTE
          </Button>
          <Button className="w-full" size="sm" variant="outline" onClick={() => baixarProposta(false)}>
            <Printer className="size-4" /> PDF completo (vendedor)
          </Button>
          <Secao titulo="Resultado do atendimento">
            <div className="grid gap-2 sm:grid-cols-3">
              <Button onClick={() => finalizar("VENDA")}>VENDA REALIZADA</Button>
              <Button variant="secondary" onClick={() => finalizar("RETORNO")}>
                RETORNO
              </Button>
              <Button variant="outline" onClick={() => salvar({ status: "NÃO FECHOU" })}>
                NÃO FECHOU
              </Button>
            </div>
            {ficha.status === "NÃO FECHOU" && (
              <div className="mt-3 space-y-2">
                <Label>Motivo do não fechamento</Label>
                <div className="flex flex-wrap gap-2">
                  {motivosNaoFechou.map((m) => (
                    <Pilula
                      key={m}
                      ativo={ficha.motivo_nao_fechamento === m}
                      onClick={() => salvar({ motivo_nao_fechamento: m })}
                    >
                      {m}
                    </Pilula>
                  ))}
                </div>
                <Textarea
                  placeholder="Observação"
                  defaultValue={ficha.observacao ?? ""}
                  onBlur={(e) => salvar({ observacao: e.target.value })}
                />
              </div>
            )}
          </Secao>
        </>
      )}

      {etapa === 6 && (
        <Secao titulo="Atitude para fidelizar" descricao="Confirme se tudo ficou claro para o cliente.">
          {checklistFidelizar.map((item) => (
            <ItemCheck
              key={item}
              texto={item}
              marcado={Boolean(ficha.rocha?.[`fidelizar:${item}`])}
              onMudar={(v) => marcarChecklist("fidelizar", item, v)}
            />
          ))}
          <FechamentoFinal ficha={ficha} finalizar={finalizar} motivos={motivosNaoFechou} />
        </Secao>
      )}

      {parabens && (
        <Secao titulo="🎉 Parabéns pela venda!">
          <p className="text-sm">
            Excelente trabalho! Os dados de <b>{ficha.cliente_nome}</b> foram salvos na sua lista de clientes para
            você mandar uma mensagem daqui a um ano.
          </p>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => navigate({ to: "/clientes" })}>Ver meus clientes</Button>
            <Button variant="outline" onClick={() => navigate({ to: "/inicio" })}>Voltar ao início</Button>
          </div>
        </Secao>
      )}

      <div className="flex justify-between gap-2">
        <Button variant="ghost" disabled={etapa === 0} onClick={() => setEtapa(etapa - 1)}>
          Voltar
        </Button>
        <Button variant="secondary" disabled={etapa === etapas.length - 1} onClick={() => setEtapa(etapa + 1)}>
          Próxima etapa
        </Button>
      </div>

      <BaseAtiva />
    </div>
  );
}

function Secao({ titulo, descricao, children }: { titulo: string; descricao?: string; children: React.ReactNode }) {
  return (
    <section className="card-grande space-y-3 p-4">
      <div>
        <h2 className="text-base font-bold">{titulo}</h2>
        {descricao && <p className="text-xs text-muted-foreground">{descricao}</p>}
      </div>
      {children}
    </section>
  );
}

function ItemCheck({ texto, marcado, onMudar }: { texto: string; marcado: boolean; onMudar: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 rounded-xl bg-secondary/60 p-3 text-sm">
      <Checkbox checked={marcado} onCheckedChange={(v) => onMudar(Boolean(v))} />
      {texto}
    </label>
  );
}

function Pilula({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-2 text-xs font-medium transition-colors",
        ativo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
      )}
    >
      {children}
    </button>
  );
}

function CampoTexto({
  rotulo,
  valor,
  onSalvar,
}: {
  rotulo: string;
  valor: string | null | undefined;
  onSalvar: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{rotulo}</Label>
      <Input defaultValue={valor ?? ""} onBlur={(e) => onSalvar(e.target.value)} />
    </div>
  );
}

function Selecao({
  rotulo,
  valor,
  opcoes,
  onMudar,
}: {
  rotulo: string;
  valor: string;
  opcoes: { valor: string; texto: string }[];
  onMudar: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{rotulo}</Label>
      <select
        className="h-11 w-full rounded-lg border bg-background px-3 text-sm"
        value={valor}
        onChange={(e) => onMudar(e.target.value)}
      >
        <option value="">Selecione…</option>
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </div>
  );
}

function Total({ rotulo, valor, destaque }: { rotulo: string; valor: number; destaque?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-xl px-3 py-2 text-sm",
        destaque ? "bg-primary text-primary-foreground font-bold" : "bg-secondary",
      )}
    >
      <span>{rotulo}</span>
      <span className="font-semibold">{brl(valor)}</span>
    </div>
  );
}

function ResumoOferta({
  ficha,
  totais,
  plano,
  aparelho,
}: {
  ficha: Atendimento;
  totais: { totalA: number; totalB: number; totalC: number; totalF: number; totalPlano: number; totalProdutos: number };
  plano: string | null;
  aparelho: string | null;
}) {
  const parcela =
    ficha.forma_pagamento && ficha.preco_aparelho != null
      ? (Number(ficha.preco_aparelho) + Number(ficha.protecao_valor ?? 0)) / ficha.forma_pagamento
      : null;
  return (
    <section className="card-grande space-y-3 p-4">
      <h2 className="text-base font-bold">Resumo da oferta</h2>
      <dl className="space-y-1.5 text-sm">
        <Linha rotulo="Cliente" valor={ficha.cliente_nome || "—"} />
        <Linha rotulo="Plano" valor={plano ? `${plano} — ${brl(totais.totalA)}/mês` : "—"} />
        <Linha rotulo="Pacotes adicionais" valor={brl(totais.totalB)} />
        <Linha rotulo="Aparelho" valor={aparelho ? `${aparelho} — ${brl(Number(ficha.preco_aparelho ?? 0))}` : "—"} />
        <Linha
          rotulo="Forma de pagamento"
          valor={
            ficha.forma_pagamento && parcela
              ? `${ficha.forma_pagamento}x de ${brl(parcela)}`
              : "—"
          }
        />
        <Linha rotulo="Proteção de tela" valor={brl(Number(ficha.protecao_valor ?? 0))} />
        <Linha
          rotulo="Seguro Total"
          valor={ficha.seguro_total_valor != null ? brl(Number(ficha.seguro_total_valor)) : "não consultado"}
        />
        <Linha rotulo="Acessórios" valor={brl(totais.totalF)} />
      </dl>
      <Total rotulo="TOTAL PRODUTOS E SERVIÇOS" valor={totais.totalProdutos} destaque />
      <Total rotulo="TOTAL MENSAL TIM" valor={totais.totalPlano} destaque />
    </section>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3 border-b pb-1 last:border-0">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd className="text-right font-medium">{valor}</dd>
    </div>
  );
}

function FechamentoFinal({
  ficha,
  finalizar,
  motivos,
}: {
  ficha: Atendimento;
  finalizar: (status: string, extra?: Record<string, unknown>) => void;
  motivos: readonly string[];
}) {
  const [resposta, setResposta] = useState<"sim" | "nao" | null>(null);
  const [nome, setNome] = useState(ficha.cliente_nome ?? "");
  const [telefone, setTelefone] = useState(ficha.telefone ?? "");
  const [motivo, setMotivo] = useState(ficha.motivo_nao_fechamento ?? "");
  const [obs, setObs] = useState(ficha.observacao ?? "");

  function confirmar() {
    if (!nome.trim() || telefone.replace(/\D/g, "").length < 10) {
      toast.error("Informe o nome e o WhatsApp do cliente com DDD.");
      return;
    }
    const extra = { cliente_nome: nome.trim(), telefone: telefone.trim(), observacao: obs || null };
    if (resposta === "sim") {
      finalizar("VENDA", extra);
      return;
    }
    if (!motivo) {
      toast.error("Escolha o motivo do não fechamento.");
      return;
    }
    finalizar("NÃO FECHOU", { ...extra, motivo_nao_fechamento: motivo, contatos_whatsapp: {} });
  }

  return (
    <div className="mt-4 space-y-3 rounded-2xl border p-4">
      <p className="text-center text-base font-bold">A venda foi fechada?</p>
      <div className="grid grid-cols-2 gap-2">
        <Button className="h-14 text-base" variant={resposta === "sim" ? "default" : "outline"} onClick={() => setResposta("sim")}>
          SIM
        </Button>
        <Button className="h-14 text-base" variant={resposta === "nao" ? "destructive" : "outline"} onClick={() => setResposta("nao")}>
          NÃO
        </Button>
      </div>
      {resposta && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {resposta === "sim"
              ? "Os dados vão para a sua lista de clientes, para contato daqui a um ano."
              : "Vamos te lembrar de mandar WhatsApp para este cliente em 1, 2 e 3 dias."}
          </p>
          <div className="space-y-1.5">
            <Label>Nome do cliente</Label>
            <Input value={nome} onChange={(e) => setNome(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>WhatsApp (com DDD)</Label>
            <Input inputMode="tel" placeholder="(11) 99999-9999" value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          </div>
          {resposta === "nao" && (
            <div className="space-y-1.5">
              <Label>Motivo do não fechamento</Label>
              <div className="flex flex-wrap gap-2">
                {motivos.map((m) => (
                  <Pilula key={m} ativo={motivo === m} onClick={() => setMotivo(m)}>
                    {m}
                  </Pilula>
                ))}
              </div>
            </div>
          )}
          <Textarea placeholder="Observação (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} />
          <Button className="h-12 w-full" onClick={confirmar}>
            <CheckCircle2 className="size-5" /> FINALIZAR ATENDIMENTO
          </Button>
        </div>
      )}
    </div>
  );
}
