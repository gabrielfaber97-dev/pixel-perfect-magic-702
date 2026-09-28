import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CONFIG_PARCELAMENTO_FALLBACK, type ConfigParcelamento } from "./parcelamento";

export type Papel = "consultor" | "gerente" | "administrador";

export type Sessao = {
  userId: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  papeis: Papel[];
  loja: { id: string; nome: string; uf: string; regiao: string; cidade: string | null } | null;
  temPin: boolean;
};

export function useSessao() {
  return useQuery({
    queryKey: ["sessao"],
    queryFn: async (): Promise<Sessao | null> => {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) return null;
      const [{ data: perfil }, { data: roles }] = await Promise.all([
        supabase
          .from("profiles")
          .select("nome, email, telefone, pin_hash, store_id, stores(id, nome, uf, regiao, cidade)")
          .eq("id", user.id)
          .maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      const loja = (perfil as { stores?: Sessao["loja"] } | null)?.stores ?? null;
      return {
        userId: user.id,
        nome: perfil?.nome || user.email?.split("@")[0] || "Consultor",
        email: perfil?.email ?? user.email ?? null,
        telefone: perfil?.telefone ?? null,
        papeis: ((roles ?? []).map((r) => r.role) as Papel[]) ?? [],
        loja,
        temPin: Boolean(perfil?.pin_hash),
      };
    },
  });
}

export function ehGestao(papeis: Papel[] | undefined) {
  return Boolean(papeis?.some((p) => p === "gerente" || p === "administrador"));
}
export function ehAdmin(papeis: Papel[] | undefined) {
  return Boolean(papeis?.includes("administrador"));
}

export type Configuracoes = {
  parcelamento: ConfigParcelamento;
  operacao: { uf: string; regiao: string; pitzi_url: string };
  bases: { tabela_aparelhos: string | null; mapa_ofertas: string | null };
};

export function useConfiguracoes() {
  return useQuery({
    queryKey: ["configuracoes"],
    queryFn: async (): Promise<Configuracoes> => {
      const { data, error } = await supabase.from("app_settings").select("key, value");
      if (error) throw error;
      const mapa = new Map((data ?? []).map((r) => [r.key, r.value as Record<string, unknown>]));
      return {
        parcelamento: {
          ...CONFIG_PARCELAMENTO_FALLBACK,
          ...((mapa.get("parcelamento") ?? {}) as Partial<ConfigParcelamento>),
        },
        operacao: {
          uf: "SP",
          regiao: "SP INTERIOR",
          pitzi_url: "",
          ...((mapa.get("operacao") ?? {}) as Record<string, string>),
        },
        bases: {
          tabela_aparelhos: null,
          mapa_ofertas: null,
          ...((mapa.get("bases") ?? {}) as Record<string, string | null>),
        },
      };
    },
  });
}

export function useSalvarConfiguracao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: string; value: Record<string, unknown> }) => {
      const { error } = await supabase
        .from("app_settings")
        .update({ value: value as never, updated_at: new Date().toISOString() })
        .eq("key", key);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["configuracoes"] }),
  });
}

/** Lista genérica de catálogo com ordenação por nome/modelo. */
export function useCatalogo<T = Record<string, unknown>>(
  tabela: "plans" | "devices" | "device_specs" | "internet_plans" | "services" | "accessories" | "insurance_products" | "stores" | "profiles",
  ordem = "created_at",
) {
  return useQuery({
    queryKey: ["catalogo", tabela],
    queryFn: async () => {
      const { data, error } = await supabase.from(tabela).select("*").order(ordem, { ascending: true });
      if (error) throw error;
      return (data ?? []) as T[];
    },
  });
}

export function useSalvarRegistro(tabela: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, valores }: { id?: string | undefined; valores: Record<string, unknown> }) => {
      if (id) {
        const { error } = await supabase.from(tabela as never).update(valores as never).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from(tabela as never).insert(valores as never);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["catalogo", tabela] }),
  });
}

export function useExcluirRegistro(tabela: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(tabela as never).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["catalogo", tabela] }),
  });
}

export type Atendimento = {
  id: string;
  consultor_id: string;
  store_id: string | null;
  status: string;
  treinamento: boolean;
  cliente_nome: string | null;
  telefone: string | null;
  cep: string | null;
  operadora_atual: string | null;
  gasto_atual: number | null;
  qtd_linhas: number | null;
  motivo_visita: string | null;
  aparelho_atual_marca: string | null;
  aparelho_atual_modelo: string | null;
  aparelho_atual_memoria: string | null;
  valoriza: string[] | null;
  plan_id: string | null;
  plan_movimentacao: string | null;
  device_id: string | null;
  preco_aparelho: number | null;
  forma_pagamento: number | null;
  protecao_valor: number | null;
  seguro_total_valor: number | null;
  seguro_total_consultado_em: string | null;
  internet_plan_id: string | null;
  servicos: { id: string; nome: string; preco: number }[];
  acessorios: { id: string; nome: string; preco: number }[];
  rocha: Record<string, boolean | string>;
  objecao: string | null;
  motivo_nao_fechamento: string | null;
  observacao: string | null;
  total_plano: number | null;
  total_produtos: number | null;
  created_at: string;
  finalizado_em: string | null;
};

export function useAtendimento(id: string) {
  return useQuery({
    queryKey: ["atendimento", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("attendances").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as unknown as Atendimento | null;
    },
  });
}

export function useAtendimentos(opcoes?: {
  treinamento?: boolean | undefined;
  consultorId?: string | undefined;
}) {
  return useQuery({
    queryKey: ["atendimentos", opcoes],
    queryFn: async () => {
      let q = supabase.from("attendances").select("*").order("created_at", { ascending: false }).limit(300);
      if (opcoes?.treinamento !== undefined) q = q.eq("treinamento", opcoes.treinamento);
      if (opcoes?.consultorId) q = q.eq("consultor_id", opcoes.consultorId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Atendimento[];
    },
  });
}

export function useAtualizarAtendimento(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (valores: Record<string, unknown>) => {
      const { error } = await supabase
        .from("attendances")
        .update({ ...valores, updated_at: new Date().toISOString() } as never)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["atendimento", id] });
      qc.invalidateQueries({ queryKey: ["atendimentos"] });
    },
  });
}

export function useCriarAtendimento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      consultorId,
      storeId,
      treinamento,
    }: {
      consultorId: string;
      storeId: string | null;
      treinamento?: boolean;
    }) => {
      const { data, error } = await supabase
        .from("attendances")
        .insert({ consultor_id: consultorId, store_id: storeId, treinamento: treinamento ?? false } as never)
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["atendimentos"] }),
  });
}
