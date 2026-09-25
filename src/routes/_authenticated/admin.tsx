import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { definirPin } from "@/lib/auth.functions";
import { excluirConsultorLoja } from "@/lib/lojas.functions";
import { ehAdmin, useCatalogo, useConfiguracoes, useSalvarConfiguracao, useSessao, type Papel } from "@/lib/dados";
import { Atualizacoes } from "@/components/Atualizacoes";
import { GestaoMetas } from "@/components/GestaoMetas";
import { ConvitesLoja } from "@/components/ConvitesLoja";
import { EditorCatalogo, type CampoEditor } from "@/components/EditorCatalogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Administração | Rocha Sales" },
      { name: "description", content: "Cadastro de planos, aparelhos, preços, seguros, lojas, equipe e regras de parcelamento." },
      { property: "og:title", content: "Administração | Rocha Sales" },
      { property: "og:description", content: "Alimente as tabelas comerciais do sistema." },
    ],
  }),
  component: Admin,
});

const camposPlano: CampoEditor[] = [
  { nome: "nome", rotulo: "Nome do plano" },
  { nome: "categoria", rotulo: "Categoria" },
  { nome: "preco", rotulo: "Preço mensal fidelizado (R$)", tipo: "moeda" },
  { nome: "preco_nao_fidelizado", rotulo: "Preço não fidelizado (R$)", tipo: "moeda" },
  { nome: "preco_gross_migra", rotulo: "Preço Gross / Migra (R$)", tipo: "moeda" },
  { nome: "preco_portabilidade", rotulo: "Preço portabilidade (R$)", tipo: "moeda" },
  { nome: "preco_por_pessoa", rotulo: "Preço por pessoa (família) (R$)", tipo: "moeda" },
  { nome: "foco_oferta", rotulo: "Foco de oferta", tipo: "longo" },
  { nome: "gb", rotulo: "Franquia (GB)" },
  { nome: "bonus", rotulo: "Bônus" },
  { nome: "redes_sociais", rotulo: "Redes sociais" },
  { nome: "ligacoes", rotulo: "Ligações" },
  { nome: "sms", rotulo: "SMS" },
  { nome: "roaming", rotulo: "Roaming" },
  { nome: "pacote_internacional", rotulo: "Pacote internacional" },
  { nome: "fidelizacao", rotulo: "Fidelização" },
  { nome: "movimentacao", rotulo: "Movimentação", tipo: "opcoes", opcoes: ["NOVA LINHA", "PORTABILIDADE", "MIGRAÇÃO", "TROCA", "UPGRADE", "BASE", "REFIDELIZAÇÃO"] },
  { nome: "uf", rotulo: "UF" },
  { nome: "ddd", rotulo: "DDD" },
  { nome: "regiao", rotulo: "Região (ex.: SP INTERIOR ou NACIONAL)" },
  { nome: "canal", rotulo: "Canal" },
  { nome: "vigencia_inicio", rotulo: "Vigência inicial", tipo: "data" },
  { nome: "vigencia_fim", rotulo: "Vigência final", tipo: "data" },
  { nome: "versao", rotulo: "Versão da tabela" },
  { nome: "status", rotulo: "Status", tipo: "opcoes", opcoes: ["ATIVO", "RASCUNHO", "ARQUIVADO"] },
  { nome: "beneficios", rotulo: "Benefícios", tipo: "longo" },
];

const camposAparelho: CampoEditor[] = [
  { nome: "marca", rotulo: "Marca" },
  { nome: "modelo", rotulo: "Modelo" },
  { nome: "memoria", rotulo: "Memória" },
  { nome: "cor", rotulo: "Cor" },
  { nome: "sku", rotulo: "Código / SKU" },
  { nome: "preco_avulso", rotulo: "Preço avulso (R$)", tipo: "moeda" },
  { nome: "preco_com_plano", rotulo: "Preço com plano (R$)", tipo: "moeda" },
  { nome: "plano_referencia", rotulo: "Plano utilizado no preço" },
  { nome: "ativo", rotulo: "Ativo", tipo: "booleano" },
];

const camposSpecs: CampoEditor[] = [
  { nome: "marca", rotulo: "Marca" },
  { nome: "modelo", rotulo: "Modelo" },
  { nome: "memoria", rotulo: "Memória" },
  { nome: "ano", rotulo: "Ano", tipo: "numero" },
  { nome: "tela", rotulo: "Tela" },
  { nome: "tipo_tela", rotulo: "Tecnologia da tela" },
  { nome: "taxa_atualizacao", rotulo: "Hz" },
  { nome: "processador", rotulo: "Processador" },
  { nome: "ram", rotulo: "RAM" },
  { nome: "armazenamento", rotulo: "Armazenamento" },
  { nome: "camera_principal", rotulo: "Câmera principal" },
  { nome: "ultrawide", rotulo: "Ultra-wide" },
  { nome: "teleobjetiva", rotulo: "Zoom" },
  { nome: "camera_frontal", rotulo: "Selfie" },
  { nome: "video", rotulo: "Vídeo" },
  { nome: "bateria", rotulo: "Bateria" },
  { nome: "carregamento", rotulo: "Carregamento" },
  { nome: "carregamento_sem_fio", rotulo: "Carregamento sem fio" },
  { nome: "resistencia_agua", rotulo: "Resistência à água" },
  { nome: "sistema", rotulo: "Sistema" },
  { nome: "fonte", rotulo: "Fonte da informação" },
  { nome: "recursos", rotulo: "Recursos", tipo: "longo" },
];

function Admin() {
  const { data: sessao } = useSessao();
  if (sessao && !ehAdmin(sessao.papeis)) {
    return <p className="text-sm text-destructive">Área restrita ao administrador.</p>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">Administração</h1>
      <Tabs defaultValue="atualizacoes">
        <TabsList className="flex w-full flex-wrap justify-start">
          <TabsTrigger value="atualizacoes">Atualizações</TabsTrigger>
          <TabsTrigger value="metas">Metas</TabsTrigger>
          <TabsTrigger value="config">Configurações</TabsTrigger>
          <TabsTrigger value="planos">Planos</TabsTrigger>
          <TabsTrigger value="aparelhos">Aparelhos</TabsTrigger>
          <TabsTrigger value="specs">Especificações</TabsTrigger>
          <TabsTrigger value="internet">Internet</TabsTrigger>
          <TabsTrigger value="servicos">Pacotes</TabsTrigger>
          <TabsTrigger value="acessorios">Acessórios</TabsTrigger>
          <TabsTrigger value="seguros">Seguros</TabsTrigger>
          <TabsTrigger value="lojas">Lojas</TabsTrigger>
          <TabsTrigger value="equipe">Equipe</TabsTrigger>
        </TabsList>

        <TabsContent value="atualizacoes" className="mt-4">
          <Atualizacoes />
        </TabsContent>
        <TabsContent value="metas" className="mt-4">
          <GestaoMetas />
        </TabsContent>
        <TabsContent value="config" className="mt-4">
          <Configuracoes />
        </TabsContent>
        <TabsContent value="planos" className="mt-4">
          <EditorCatalogo
            tabela="plans"
            titulo="Planos e ofertas"
            descricao="A oferta usada no atendimento é filtrada pela região da loja. Use NACIONAL quando valer para todas."
            campos={camposPlano}
            ordem="nome"
            resumo={(r) => `${r["nome"]} · ${r["regiao"] ?? r["uf"] ?? "—"} · ${r["preco"] ? `R$ ${r["preco"]}` : "sem preço"}`}
          />
        </TabsContent>
        <TabsContent value="aparelhos" className="mt-4">
          <EditorCatalogo
            tabela="devices"
            titulo="Tabela de aparelhos"
            descricao="Preço avulso e preço com plano. O parcelamento é calculado a partir daqui."
            campos={camposAparelho}
            ordem="marca"
            resumo={(r) => `${r["marca"]} ${r["modelo"]} ${r["memoria"] ?? ""} · ${r["preco_com_plano"] ? `R$ ${r["preco_com_plano"]} com plano` : "sem preço"}`}
          />
        </TabsContent>
        <TabsContent value="specs" className="mt-4">
          <EditorCatalogo
            tabela="device_specs"
            titulo="Especificações dos aparelhos"
            descricao="Usadas no comparador. O sistema nunca inventa características: só mostra o que estiver aqui."
            campos={camposSpecs}
            ordem="marca"
            resumo={(r) => `${r["marca"]} ${r["modelo"]} ${r["memoria"] ?? ""}`}
          />
        </TabsContent>
        <TabsContent value="internet" className="mt-4">
          <EditorCatalogo
            tabela="internet_plans"
            titulo="Internet residencial"
            campos={[
              { nome: "nome", rotulo: "Plano" },
              { nome: "tecnologia", rotulo: "Tecnologia" },
              { nome: "velocidade", rotulo: "Velocidade" },
              { nome: "franquia", rotulo: "Franquia" },
              { nome: "modem", rotulo: "Modem / roteador" },
              { nome: "preco", rotulo: "Preço mensal (R$)", tipo: "moeda" },
              { nome: "beneficios", rotulo: "Benefícios", tipo: "longo" },
              { nome: "ativo", rotulo: "Ativo", tipo: "booleano" },
            ]}
            ordem="nome"
            resumo={(r) => `${r["nome"]} · ${r["velocidade"] ?? "—"} · ${r["preco"] ? `R$ ${r["preco"]}` : "sem preço"}`}
          />
        </TabsContent>
        <TabsContent value="servicos" className="mt-4">
          <EditorCatalogo
            tabela="services"
            titulo="Pacotes adicionais"
            descricao="Deezer, Disney+, Netflix, HBO Max e outros."
            campos={[
              { nome: "nome", rotulo: "Serviço" },
              { nome: "preco", rotulo: "Preço mensal (R$)", tipo: "moeda" },
              { nome: "vigencia_fim", rotulo: "Vigência final", tipo: "data" },
              { nome: "ativo", rotulo: "Ativo", tipo: "booleano" },
            ]}
            ordem="nome"
            resumo={(r) => `${r["nome"]} · ${r["preco"] ? `R$ ${r["preco"]}` : "sem preço"}`}
          />
        </TabsContent>
        <TabsContent value="acessorios" className="mt-4">
          <EditorCatalogo
            tabela="accessories"
            titulo="Acessórios"
            campos={[
              { nome: "nome", rotulo: "Acessório" },
              { nome: "sku", rotulo: "Código / SKU" },
              { nome: "preco", rotulo: "Preço (R$)", tipo: "moeda" },
              { nome: "ativo", rotulo: "Ativo", tipo: "booleano" },
            ]}
            ordem="nome"
            resumo={(r) => `${r["nome"]} · ${r["preco"] ? `R$ ${r["preco"]}` : "sem preço"}`}
          />
        </TabsContent>
        <TabsContent value="seguros" className="mt-4">
          <EditorCatalogo
            tabela="insurance_products"
            titulo="Seguros"
            descricao="O Seguro Total/Pitzi não tem preço fixo: o valor é consultado no atendimento."
            campos={[
              { nome: "nome", rotulo: "Produto" },
              { nome: "tipo", rotulo: "Tipo", tipo: "opcoes", opcoes: ["PROTEÇÃO DE TELA", "SEGURO TOTAL", "OUTROS"] },
              { nome: "preco", rotulo: "Preço (R$) — deixe vazio se for consultado", tipo: "moeda" },
              { nome: "observacao", rotulo: "Observação", tipo: "longo" },
              { nome: "ativo", rotulo: "Ativo", tipo: "booleano" },
            ]}
            ordem="nome"
            resumo={(r) => `${r["nome"]} · ${r["tipo"]}`}
          />
        </TabsContent>
        <TabsContent value="lojas" className="mt-4 space-y-4">
          <ConvitesLoja />
          <EditorCatalogo
            tabela="stores"
            titulo="Lojas e regiões"
            descricao="A região da loja define quais ofertas aparecem no atendimento."
            campos={[
              { nome: "nome", rotulo: "Nome da loja" },
              { nome: "codigo", rotulo: "Código" },
              { nome: "uf", rotulo: "UF" },
              { nome: "cidade", rotulo: "Cidade" },
              { nome: "ddd", rotulo: "DDD" },
              { nome: "regiao", rotulo: "Região" },
              { nome: "canal", rotulo: "Canal" },
              { nome: "ativa", rotulo: "Ativa", tipo: "booleano" },
            ]}
            ordem="nome"
            resumo={(r) => `${r["nome"]} · ${r["regiao"]} · ${r["uf"]}`}
          />
        </TabsContent>
        <TabsContent value="equipe" className="mt-4">
          <Equipe />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Configuracoes() {
  const { data: config } = useConfiguracoes();
  const salvar = useSalvarConfiguracao();
  const [parcelamento, setParcelamento] = useState(config?.parcelamento);
  const [operacao, setOperacao] = useState(config?.operacao);
  const [bases, setBases] = useState(config?.bases);

  useEffect(() => {
    if (config) {
      setParcelamento(config.parcelamento);
      setOperacao(config.operacao);
      setBases(config.bases);
    }
  }, [config]);

  if (!parcelamento || !operacao || !bases) return <p className="text-sm text-muted-foreground">Carregando…</p>;

  async function gravar(key: string, value: Record<string, unknown>) {
    try {
      await salvar.mutateAsync({ key, value });
      toast.success("Configuração salva.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  }

  return (
    <div className="space-y-4">
      <section className="card-grande space-y-3 p-4">
        <h2 className="text-base font-bold">Parcelamento e proteção de tela</h2>
        <p className="text-xs text-muted-foreground">
          Estes valores alimentam todas as simulações. Se a política comercial mudar, basta alterar aqui.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ["parcelas_padrao", "Parcelamento padrão"],
              ["protecao_12x", "Proteção 12x (R$)"],
              ["protecao_21x", "Proteção 21x (R$)"],
              ["max_padrao", "Máximo padrão"],
              ["max_protecao_12", "Máximo com proteção 12"],
              ["max_protecao_21", "Máximo com proteção 21"],
            ] as const
          ).map(([chave, rotulo]) => (
            <div key={chave} className="space-y-1.5">
              <Label className="text-xs">{rotulo}</Label>
              <Input
                inputMode="decimal"
                value={String(parcelamento[chave])}
                onChange={(e) =>
                  setParcelamento({ ...parcelamento, [chave]: Number(e.target.value.replace(",", ".")) || 0 })
                }
              />
            </div>
          ))}
        </div>
        <Button onClick={() => gravar("parcelamento", { ...parcelamento })}>Salvar parcelamento</Button>
      </section>

      <section className="card-grande space-y-3 p-4">
        <h2 className="text-base font-bold">Operação</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">UF</Label>
            <Input value={operacao.uf} onChange={(e) => setOperacao({ ...operacao, uf: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Região</Label>
            <Input value={operacao.regiao} onChange={(e) => setOperacao({ ...operacao, regiao: e.target.value })} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs">Endereço da consulta Pitzi (Seguro Total)</Label>
            <Input
              placeholder="https://…"
              value={operacao.pitzi_url}
              onChange={(e) => setOperacao({ ...operacao, pitzi_url: e.target.value })}
            />
          </div>
        </div>
        <Button onClick={() => gravar("operacao", { ...operacao })}>Salvar operação</Button>
      </section>

      <section className="card-grande space-y-3 p-4">
        <h2 className="text-base font-bold">Datas das bases comerciais</h2>
        <p className="text-xs text-muted-foreground">
          Aparecem discretamente em cada simulação para o consultor saber qual base está em uso.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">Tabela de aparelhos</Label>
            <Input
              type="date"
              value={bases.tabela_aparelhos ?? ""}
              onChange={(e) => setBases({ ...bases, tabela_aparelhos: e.target.value || null })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Mapa de ofertas</Label>
            <Input
              type="date"
              value={bases.mapa_ofertas ?? ""}
              onChange={(e) => setBases({ ...bases, mapa_ofertas: e.target.value || null })}
            />
          </div>
        </div>
        <Button onClick={() => gravar("bases", { ...bases })}>Salvar datas</Button>
      </section>
    </div>
  );
}

type PerfilLinha = { id: string; nome: string; email: string | null; ativo: boolean; store_id: string | null };

function Equipe() {
  const { data: equipe } = useCatalogo<PerfilLinha>("profiles", "nome");
  const { data: lojas } = useCatalogo<{ id: string; nome: string }>("stores", "nome");
  const qc = useQueryClient();
  const gravarPin = useServerFn(definirPin);
  const excluir = useServerFn(excluirConsultorLoja);
  const [papeis, setPapeis] = useState<Record<string, Papel[]>>({});
  const [pins, setPins] = useState<Record<string, string>>({});

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.from("user_roles").select("user_id, role");
      const mapa: Record<string, Papel[]> = {};
      for (const r of data ?? []) {
        mapa[r.user_id] = [...(mapa[r.user_id] ?? []), r.role as Papel];
      }
      setPapeis(mapa);
    })();
  }, [equipe]);

  async function definirPapel(userId: string, papel: Papel) {
    await supabase.from("user_roles").delete().eq("user_id", userId);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role: papel });
    if (error) {
      toast.error(error.message);
      return;
    }
    setPapeis({ ...papeis, [userId]: [papel] });
    toast.success("Perfil de acesso atualizado.");
  }

  async function atualizarPerfil(
    userId: string,
    valores: { store_id?: string | null; ativo?: boolean },
  ) {
    const { error } = await supabase.from("profiles").update(valores).eq("id", userId);
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["catalogo", "profiles"] });
    toast.success("Consultor atualizado.");
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-base font-bold">Equipe</h2>
        <p className="text-xs text-muted-foreground">
          Cada consultor cria o primeiro acesso com e-mail e senha; aqui você define o perfil, a loja e o PIN.
        </p>
      </div>
      {equipe?.map((p) => (
        <div key={p.id} className="card-grande space-y-3 p-4">
          <div>
            <p className="font-semibold">{p.nome}</p>
            <p className="text-xs text-muted-foreground">{p.email}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Perfil de acesso</Label>
              <select
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm"
                value={papeis[p.id]?.[0] ?? ""}
                onChange={(e) => void definirPapel(p.id, e.target.value as Papel)}
              >
                <option value="">Selecione…</option>
                <option value="consultor">Consultor</option>
                <option value="gerente">Gerente</option>
                <option value="administrador">Administrador</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Loja</Label>
              <select
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm"
                value={p.store_id ?? ""}
                onChange={(e) => void atualizarPerfil(p.id, { store_id: e.target.value || null })}
              >
                <option value="">Sem loja</option>
                {lojas?.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Definir PIN (4 ou 6 dígitos)</Label>
              <div className="flex gap-2">
                <Input
                  inputMode="numeric"
                  maxLength={6}
                  value={pins[p.id] ?? ""}
                  onChange={(e) => setPins({ ...pins, [p.id]: e.target.value.replace(/\D/g, "") })}
                />
                <Button
                  size="sm"
                  disabled={(pins[p.id]?.length ?? 0) !== 4 && (pins[p.id]?.length ?? 0) !== 6}
                  onClick={async () => {
                    try {
                      await gravarPin({ data: { pin: pins[p.id]!, consultorId: p.id } });
                      setPins({ ...pins, [p.id]: "" });
                      toast.success("PIN definido.");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Não foi possível definir o PIN.");
                    }
                  }}
                >
                  Salvar
                </Button>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => void atualizarPerfil(p.id, { ativo: !p.ativo })}>
              {p.ativo ? "Desativar consultor" : "Reativar consultor"}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={async () => {
                if (!window.confirm(`Excluir o login de ${p.nome}? Essa ação não pode ser desfeita.`)) return;
                try {
                  await excluir({ data: { consultorId: p.id } });
                  qc.invalidateQueries({ queryKey: ["catalogo", "profiles"] });
                  toast.success("Consultor excluído.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não foi possível excluir.");
                }
              }}
            >
              Excluir
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
