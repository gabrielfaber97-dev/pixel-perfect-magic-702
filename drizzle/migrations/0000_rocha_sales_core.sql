-- ROCHA SALES - Central do Consultor : núcleo
create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('consultor', 'gerente', 'administrador');

-- LOJAS
create table public.stores (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo text,
  uf text not null default 'SP',
  cidade text,
  ddd text,
  regiao text not null default 'SP INTERIOR',
  canal text default 'LOJA PROPRIA',
  ativa boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.stores to authenticated;
grant all on public.stores to service_role;
alter table public.stores enable row level security;

-- PERFIS
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  store_id uuid references public.stores(id) on delete set null,
  pin_hash text,
  pin_length int,
  pin_failed_attempts int not null default 0,
  pin_locked_until timestamptz,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_gestao(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('gerente','administrador'))
$$;

create or replace function public.is_admin(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = 'administrador')
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)), new.email)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role)
  values (new.id, case when (select count(*) from public.user_roles) = 0 then 'administrador'::public.app_role else 'consultor'::public.app_role end)
  on conflict do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create policy "perfis visiveis para autenticados" on public.profiles for select to authenticated using (true);
create policy "atualizar proprio perfil" on public.profiles for update to authenticated using (auth.uid() = id or public.is_admin(auth.uid()));
create policy "admin insere perfil" on public.profiles for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "admin remove perfil" on public.profiles for delete to authenticated using (public.is_admin(auth.uid()));

create policy "ler proprias roles" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_gestao(auth.uid()));

create policy "lojas visiveis" on public.stores for select to authenticated using (true);
create policy "admin gerencia lojas ins" on public.stores for insert to authenticated with check (public.is_admin(auth.uid()));
create policy "admin gerencia lojas upd" on public.stores for update to authenticated using (public.is_admin(auth.uid()));
create policy "admin gerencia lojas del" on public.stores for delete to authenticated using (public.is_admin(auth.uid()));

-- CONFIGURACOES
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
grant select, insert, update on public.app_settings to authenticated;
grant all on public.app_settings to service_role;
alter table public.app_settings enable row level security;
create policy "config visivel" on public.app_settings for select to authenticated using (true);
create policy "admin altera config" on public.app_settings for update to authenticated using (public.is_admin(auth.uid()));
create policy "admin cria config" on public.app_settings for insert to authenticated with check (public.is_admin(auth.uid()));

insert into public.app_settings (key, value) values
  ('parcelamento', '{"parcelas_padrao":10,"protecao_12x":499,"protecao_21x":799,"max_padrao":10,"max_protecao_12":12,"max_protecao_21":21}'),
  ('operacao', '{"uf":"SP","regiao":"SP INTERIOR","pitzi_url":""}'),
  ('bases', '{"tabela_aparelhos":null,"mapa_ofertas":null}');

-- CATALOGO: PLANOS
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  categoria text,
  uf text,
  ddd text,
  regiao text,
  canal text,
  movimentacao text,
  fidelizacao text,
  preco numeric(12,2),
  gb text,
  bonus text,
  beneficios text,
  redes_sociais text,
  ligacoes text,
  sms text,
  roaming text,
  pacote_internacional text,
  vigencia_inicio date,
  vigencia_fim date,
  versao text,
  status text not null default 'ATIVO',
  created_at timestamptz not null default now()
);

-- CATALOGO: APARELHOS
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  marca text not null,
  modelo text not null,
  memoria text,
  cor text,
  sku text,
  preco_avulso numeric(12,2),
  preco_com_plano numeric(12,2),
  plano_referencia text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.device_specs (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references public.devices(id) on delete cascade,
  marca text not null,
  modelo text not null,
  memoria text,
  ano int,
  tela text,
  tipo_tela text,
  taxa_atualizacao text,
  processador text,
  ram text,
  armazenamento text,
  camera_principal text,
  ultrawide text,
  teleobjetiva text,
  camera_frontal text,
  video text,
  bateria text,
  carregamento text,
  carregamento_sem_fio text,
  rede_5g boolean,
  nfc boolean,
  esim boolean,
  resistencia_agua text,
  sistema text,
  recursos text,
  fonte text,
  atualizado_em timestamptz not null default now()
);

create table public.internet_plans (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tecnologia text,
  velocidade text,
  franquia text,
  modem text,
  preco numeric(12,2),
  beneficios text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  preco numeric(12,2),
  vigencia_fim date,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.accessories (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  sku text,
  preco numeric(12,2),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.insurance_products (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'OUTROS',
  preco numeric(12,2),
  observacao text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- ATENDIMENTOS
create table public.attendances (
  id uuid primary key default gen_random_uuid(),
  consultor_id uuid not null references auth.users(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  status text not null default 'EM ATENDIMENTO',
  treinamento boolean not null default false,
  cliente_nome text,
  telefone text,
  cep text,
  operadora_atual text,
  gasto_atual numeric(12,2),
  qtd_linhas int,
  motivo_visita text,
  aparelho_atual_marca text,
  aparelho_atual_modelo text,
  aparelho_atual_memoria text,
  valoriza text[],
  plan_id uuid references public.plans(id) on delete set null,
  plan_movimentacao text,
  device_id uuid references public.devices(id) on delete set null,
  preco_aparelho numeric(12,2),
  forma_pagamento int,
  protecao_valor numeric(12,2),
  seguro_total_valor numeric(12,2),
  seguro_total_consultado_em timestamptz,
  seguro_total_consultado_por uuid,
  internet_plan_id uuid references public.internet_plans(id) on delete set null,
  servicos jsonb not null default '[]',
  acessorios jsonb not null default '[]',
  rocha jsonb not null default '{}',
  objecao text,
  motivo_nao_fechamento text,
  observacao text,
  total_plano numeric(12,2),
  total_produtos numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finalizado_em timestamptz
);

create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null,
  ref_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, tipo, ref_id)
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  tabela text not null,
  registro_id text,
  campo text,
  valor_anterior text,
  valor_novo text,
  created_at timestamptz not null default now()
);

-- GRANTS + RLS catalogo (leitura para todos autenticados, escrita admin)
do $$
declare t text;
begin
  foreach t in array array['plans','devices','device_specs','internet_plans','services','accessories','insurance_products']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "catalogo leitura" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "catalogo insert admin" on public.%I for insert to authenticated with check (public.is_admin(auth.uid()))', t);
    execute format('create policy "catalogo update admin" on public.%I for update to authenticated using (public.is_admin(auth.uid()))', t);
    execute format('create policy "catalogo delete admin" on public.%I for delete to authenticated using (public.is_admin(auth.uid()))', t);
  end loop;
end $$;

grant select, insert, update, delete on public.attendances to authenticated;
grant all on public.attendances to service_role;
alter table public.attendances enable row level security;
create policy "ver proprios atendimentos" on public.attendances for select to authenticated
  using (consultor_id = auth.uid() or public.is_gestao(auth.uid()));
create policy "criar proprio atendimento" on public.attendances for insert to authenticated
  with check (consultor_id = auth.uid());
create policy "editar proprio atendimento" on public.attendances for update to authenticated
  using (consultor_id = auth.uid() or public.is_gestao(auth.uid()));
create policy "excluir proprio atendimento" on public.attendances for delete to authenticated
  using (consultor_id = auth.uid() or public.is_admin(auth.uid()));

grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "favoritos proprios" on public.favorites for select to authenticated using (user_id = auth.uid());
create policy "favoritar" on public.favorites for insert to authenticated with check (user_id = auth.uid());
create policy "desfavoritar" on public.favorites for delete to authenticated using (user_id = auth.uid());

grant select, insert on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "auditoria gestao" on public.audit_logs for select to authenticated using (public.is_gestao(auth.uid()));
create policy "registrar auditoria" on public.audit_logs for insert to authenticated with check (user_id = auth.uid());

insert into public.stores (nome, codigo, uf, cidade, ddd, regiao, canal)
values ('Rocha Telecom - Loja Matriz', '001', 'SP', 'São Paulo', '11', 'SP INTERIOR', 'LOJA PROPRIA');
