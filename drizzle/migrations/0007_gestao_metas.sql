CREATE OR REPLACE FUNCTION public.my_store_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  select store_id from public.profiles where id = _user_id
$$;

CREATE TABLE public.pillars (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  nome text not null,
  aliases text[] not null default '{}',
  ativo boolean not null default true,
  ordem int not null default 0
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pillars TO authenticated;
GRANT ALL ON public.pillars TO service_role;
ALTER TABLE public.pillars ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pilares leitura" ON public.pillars FOR SELECT TO authenticated USING (true);
CREATE POLICY "pilares admin" ON public.pillars FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
INSERT INTO public.pillars (slug, nome, aliases, ordem) VALUES
 ('servicos','Serviços','{SERVIÇOS,SERVICOS,SERV.}',1),
 ('upgrade','Upgrade','{UPGRADE,UP.,UP 1,UP1,UP}',2),
 ('aparelhos','Aparelhos','{AP.,AP,APARELHOS}',3),
 ('seguros','Seguros','{SEG.,SEG,SEGUROS}',4),
 ('acessorios','Acessórios','{ACESS.,ACESS,ACESSÓRIOS,ACESSORIOS}',5);

CREATE TABLE public.performance_imports (
  id uuid primary key default gen_random_uuid(),
  arquivo text not null,
  reference_date date not null,
  uploaded_by uuid references auth.users(id) on delete set null,
  status text not null default 'concluida',
  lojas int not null default 0,
  consultores int not null default 0,
  registros int not null default 0,
  pendencias int not null default 0,
  erros jsonb not null default '[]',
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.performance_imports TO authenticated;
GRANT ALL ON public.performance_imports TO service_role;
ALTER TABLE public.performance_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "imports admin" ON public.performance_imports FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "imports leitura gestao" ON public.performance_imports FOR SELECT TO authenticated USING (true);

CREATE TABLE public.performance_links (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('loja','consultor')),
  filial_chave text not null,
  consultor_chave text not null default '',
  filial_nome text,
  consultor_nome text,
  store_id uuid references public.stores(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  ignorado boolean not null default false,
  unique (tipo, filial_chave, consultor_chave)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.performance_links TO authenticated;
GRANT ALL ON public.performance_links TO service_role;
ALTER TABLE public.performance_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "links admin" ON public.performance_links FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE TABLE public.performance_snapshots (
  id uuid primary key default gen_random_uuid(),
  import_id uuid references public.performance_imports(id) on delete cascade,
  reference_date date not null,
  filial_nome text not null,
  filial_chave text not null,
  store_id uuid references public.stores(id) on delete set null,
  consultor_nome text,
  consultor_chave text not null default '',
  consultant_id uuid references auth.users(id) on delete set null,
  pillar_slug text not null,
  meta numeric,
  realizado numeric,
  tendencia_planilha numeric,
  dias_mes numeric,
  dias_realizados numeric,
  dias_restantes numeric,
  falta numeric,
  atingimento numeric,
  necessidade_diaria numeric,
  media_diaria numeric,
  projecao numeric,
  projecao_pct numeric,
  created_at timestamptz not null default now(),
  unique (reference_date, filial_chave, consultor_chave, pillar_slug)
);
CREATE INDEX ON public.performance_snapshots (reference_date);
CREATE INDEX ON public.performance_snapshots (store_id);
CREATE INDEX ON public.performance_snapshots (consultant_id);
CREATE INDEX ON public.performance_snapshots (pillar_slug);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.performance_snapshots TO authenticated;
GRANT ALL ON public.performance_snapshots TO service_role;
ALTER TABLE public.performance_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "snap admin" ON public.performance_snapshots FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "snap proprio" ON public.performance_snapshots FOR SELECT TO authenticated USING (consultant_id = auth.uid());
CREATE POLICY "snap gerente loja" ON public.performance_snapshots FOR SELECT TO authenticated
  USING (store_id IS NOT NULL AND public.has_role(auth.uid(),'gerente') AND store_id = public.my_store_id(auth.uid()));