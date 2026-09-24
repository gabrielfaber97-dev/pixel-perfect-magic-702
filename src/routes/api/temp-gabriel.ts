import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/temp-gabriel")({
  server: { handlers: { POST: async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: "gabriel@rochasales.local", password: crypto.randomUUID(), email_confirm: true, user_metadata: { nome: "Gabriel" },
    });
    if (error) return new Response("ERRO:" + error.message, { status: 500 });
    const r = await supabaseAdmin.from("profiles").update({ nome: "Gabriel", email: "gabriel@rochasales.local" }).eq("id", data.user.id);
    return new Response("CRIADO:" + data.user.id + " " + (r.error?.message ?? ""));
  } } },
});
