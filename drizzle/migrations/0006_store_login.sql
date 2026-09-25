ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS senha_hash text;
CREATE UNIQUE INDEX IF NOT EXISTS stores_codigo_unico ON public.stores (upper(codigo)) WHERE codigo IS NOT NULL;

CREATE TABLE public.store_invites (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  usado_em timestamptz,
  store_id uuid references public.stores(id) on delete set null,
  criado_por uuid,
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_invites TO authenticated;
GRANT ALL ON public.store_invites TO service_role;
ALTER TABLE public.store_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "convites admin sel" ON public.store_invites FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "convites admin ins" ON public.store_invites FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "convites admin del" ON public.store_invites FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.set_store_password(_store_id uuid, _senha text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions' AS $$
begin
  if length(_senha) < 6 then raise exception 'Senha deve ter ao menos 6 caracteres'; end if;
  update public.stores set senha_hash = extensions.crypt(_senha, extensions.gen_salt('bf', 10)) where id = _store_id;
end; $$;

CREATE OR REPLACE FUNCTION public.verify_store_password(_codigo text, _senha text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public','extensions' AS $$
declare s record;
begin
  select * into s from public.stores where upper(codigo) = upper(_codigo) and ativa limit 1;
  if s is null or s.senha_hash is null then return null; end if;
  if s.senha_hash = extensions.crypt(_senha, s.senha_hash) then return s.id; end if;
  return null;
end; $$;

REVOKE EXECUTE ON FUNCTION public.set_store_password(uuid, text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.verify_store_password(text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_store_password(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_store_password(text, text) TO service_role;