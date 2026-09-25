import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { emailSintetico, gerarTokenLoja } from "./lojas.server";

const pin = z.string().regex(/^\d{4}$|^\d{6}$/, "PIN deve ter 4 ou 6 dígitos");

export const entrarLoja = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ codigo: z.string().trim().min(1), senha: z.string().min(1) }).parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: id } = await supabaseAdmin.rpc("verify_store_password", { _codigo: data.codigo, _senha: data.senha });
    if (!id) return { ok: false as const, mensagem: "Código da loja ou senha incorretos." };
    const { data: loja } = await supabaseAdmin.from("stores").select("nome").eq("id", id).single();
    return { ok: true as const, token: gerarTokenLoja(id), nome: loja?.nome ?? "Loja" };
  });

const criarLojaSchema = z.object({
  convite: z.string().trim().min(1),
  nome: z.string().trim().min(2),
  codigo: z.string().trim().min(2).max(20),
  cidade: z.string().trim().optional(),
  ddd: z.string().trim().optional(),
  senha: z.string().min(6, "Senha deve ter ao menos 6 caracteres"),
  gerenteNome: z.string().trim().min(2),
  gerentePin: pin,
});

export const criarLoja = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => criarLojaSchema.parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: convite } = await supabaseAdmin
      .from("store_invites")
      .select("id, usado_em")
      .eq("codigo", data.convite.toUpperCase())
      .maybeSingle();
    if (!convite || convite.usado_em) return { ok: false as const, mensagem: "Código de convite inválido ou já usado." };

    const { data: existe } = await supabaseAdmin.from("stores").select("id").ilike("codigo", data.codigo).maybeSingle();
    if (existe) return { ok: false as const, mensagem: "Já existe uma loja com esse código." };

    const { data: loja, error } = await supabaseAdmin
      .from("stores")
      .insert({ nome: data.nome, codigo: data.codigo.toUpperCase(), cidade: data.cidade || null, ddd: data.ddd || null })
      .select("id, nome")
      .single();
    if (error || !loja) return { ok: false as const, mensagem: "Não foi possível criar a loja." };
    await supabaseAdmin.rpc("set_store_password", { _store_id: loja.id, _senha: data.senha });

    const r = await criarUsuario(supabaseAdmin, loja.id, data.gerenteNome, data.gerentePin, "gerente");
    if (!r.ok) return r;

    await supabaseAdmin.from("store_invites").update({ usado_em: new Date().toISOString(), store_id: loja.id }).eq("id", convite.id);
    return { ok: true as const, token: gerarTokenLoja(loja.id), nome: loja.nome };
  });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function criarUsuario(admin: any, storeId: string, nome: string, pinValor: string, papel: "consultor" | "gerente") {
  const email = emailSintetico();
  const { data: u, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    password: crypto.randomUUID() + crypto.randomUUID(),
    user_metadata: { nome },
  });
  if (error || !u?.user) return { ok: false as const, mensagem: "Não foi possível criar o login." };
  const id = u.user.id as string;
  await admin.from("profiles").upsert({ id, nome, email, store_id: storeId });
  if (papel === "gerente") await admin.from("user_roles").insert({ user_id: id, role: "gerente" });
  await admin.rpc("set_pin", { _user_id: id, _pin: pinValor });
  try {
    const { religarLoja } = await import("./metas.functions");
    await religarLoja(storeId);
  } catch { /* vínculo de metas é opcional */ }
  return { ok: true as const, id };
}

/** Gerente (ou admin) cria login de consultor na própria loja. */
export const criarConsultorLoja = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ nome: z.string().trim().min(2), pin, gerente: z.boolean().default(false) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: gestao } = await context.supabase.rpc("is_gestao", { _user_id: context.userId });
    if (!gestao) throw new Error("Apenas o gerente da loja pode cadastrar consultores.");
    const { data: perfil } = await context.supabase.from("profiles").select("store_id").eq("id", context.userId).single();
    if (!perfil?.store_id) return { ok: false as const, mensagem: "Seu usuário não está ligado a uma loja." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return criarUsuario(supabaseAdmin, perfil.store_id, data.nome, data.pin, data.gerente ? "gerente" : "consultor");
  });

/** Gerente ativa/desativa consultor da própria loja. */
export const alterarConsultorLoja = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ consultorId: z.string().uuid(), ativo: z.boolean().optional(), pin: pin.optional() }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: gestao } = await context.supabase.rpc("is_gestao", { _user_id: context.userId });
    if (!gestao) throw new Error("Sem permissão.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: eu } = await supabaseAdmin.from("profiles").select("store_id").eq("id", context.userId).single();
    const { data: alvo } = await supabaseAdmin.from("profiles").select("store_id").eq("id", data.consultorId).single();
    if (!eu?.store_id || eu.store_id !== alvo?.store_id) throw new Error("Consultor de outra loja.");
    if (data.ativo !== undefined) await supabaseAdmin.from("profiles").update({ ativo: data.ativo }).eq("id", data.consultorId);
    if (data.pin) await supabaseAdmin.rpc("set_pin", { _user_id: data.consultorId, _pin: data.pin });
    return { ok: true as const };
  });

/** Gerente exclui consultor da própria loja; administrador exclui qualquer um. */
export const excluirConsultorLoja = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ consultorId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    if (data.consultorId === context.userId) throw new Error("Você não pode excluir o próprio login.");
    const { data: admin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    const { data: gestao } = await context.supabase.rpc("is_gestao", { _user_id: context.userId });
    if (!admin && !gestao) throw new Error("Sem permissão.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!admin) {
      const { data: eu } = await supabaseAdmin.from("profiles").select("store_id").eq("id", context.userId).single();
      const { data: alvo } = await supabaseAdmin.from("profiles").select("store_id").eq("id", data.consultorId).single();
      if (!eu?.store_id || eu.store_id !== alvo?.store_id) throw new Error("Consultor de outra loja.");
    }
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.consultorId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Admin gera código de convite para nova loja. */
export const criarConvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const codigo = Array.from(crypto.getRandomValues(new Uint8Array(4)))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
    const { error } = await context.supabase.from("store_invites").insert({ codigo, criado_por: context.userId });
    if (error) throw new Error("Apenas administradores podem gerar convites.");
    return { codigo };
  });
