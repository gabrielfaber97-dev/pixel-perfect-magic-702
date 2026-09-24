import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Lista de consultores para a tela de login rápido (apenas nome, sem dados sensíveis). */
export const listarConsultores = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id, nome, pin_hash, ativo")
    .eq("ativo", true)
    .order("nome");
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    id: p.id,
    nome: p.nome || "Sem nome",
    temPin: Boolean(p.pin_hash),
  }));
});

const pinSchema = z.object({
  consultorId: z.string().uuid(),
  pin: z.string().regex(/^\d{4}$|^\d{6}$/, "PIN deve ter 4 ou 6 dígitos"),
});

/** Verifica o PIN no banco (hash bcrypt) e devolve um token de sessão de uso único. */
export const entrarComPin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => pinSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: resultado, error } = await supabaseAdmin.rpc("verify_pin", {
      _user_id: data.consultorId,
      _pin: data.pin,
    });
    if (error) throw new Error(error.message);

    const r = (resultado ?? {}) as { ok?: boolean; motivo?: string; email?: string; ate?: string };
    if (!r.ok) {
      const mensagens: Record<string, string> = {
        INATIVO: "Consultor inativo. Fale com o gerente.",
        SEM_PIN: "Este consultor ainda não cadastrou um PIN. Entre com e-mail e senha.",
        BLOQUEADO: "Muitas tentativas incorretas. Aguarde alguns minutos.",
        PIN_INVALIDO: "PIN incorreto.",
      };
      return { ok: false as const, mensagem: mensagens[r.motivo ?? ""] ?? "Não foi possível entrar." };
    }

    const { data: link, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: r.email!,
    });
    if (linkError || !link?.properties?.hashed_token) {
      return { ok: false as const, mensagem: "Não foi possível abrir a sessão. Entre com e-mail e senha." };
    }
    return { ok: true as const, tokenHash: link.properties.hashed_token, email: r.email! };
  });

const definirPinSchema = z.object({
  pin: z.string().regex(/^\d{4}$|^\d{6}$/, "PIN deve ter 4 ou 6 dígitos"),
  consultorId: z.string().uuid().optional(),
});

/** Define/troca o PIN do próprio usuário (ou de outro, se administrador). */
export const definirPin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => definirPinSchema.parse(input))
  .handler(async ({ data, context }) => {
    let alvo = context.userId;
    if (data.consultorId && data.consultorId !== context.userId) {
      const { data: isAdmin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
      if (!isAdmin) throw new Error("Apenas administradores podem definir o PIN de outro consultor.");
      alvo = data.consultorId;
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("set_pin", { _user_id: alvo, _pin: data.pin });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Entrada direta para consultores que ainda não têm PIN cadastrado. */
export const entrarSemPin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ consultorId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: perfil } = await supabaseAdmin
      .from("profiles")
      .select("email, pin_hash, ativo")
      .eq("id", data.consultorId)
      .maybeSingle();
    if (!perfil || !perfil.ativo) return { ok: false as const, mensagem: "Consultor inativo." };
    if (perfil.pin_hash) return { ok: false as const, mensagem: "Este consultor usa PIN." };
    let email = perfil.email;
    if (!email) {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(data.consultorId);
      email = u.user?.email ?? null;
    }
    if (!email) return { ok: false as const, mensagem: "Consultor sem e-mail." };
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email });
    if (error || !link?.properties?.hashed_token) return { ok: false as const, mensagem: "Não foi possível entrar." };
    return { ok: true as const, tokenHash: link.properties.hashed_token };
  });

export const criarGabrielTemp = createServerFn({ method: "POST" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: "gabriel@rochasales.local",
    password: crypto.randomUUID(),
    email_confirm: true,
    user_metadata: { nome: "Gabriel" },
  });
  if (error) throw new Error(error.message);
  await supabaseAdmin.from("profiles").update({ nome: "Gabriel", email: "gabriel@rochasales.local" }).eq("id", data.user.id);
  return { id: data.user.id };
});
