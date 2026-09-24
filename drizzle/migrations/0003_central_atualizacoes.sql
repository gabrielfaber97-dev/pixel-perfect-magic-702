ALTER TABLE public.devices
  ADD COLUMN IF NOT EXISTS codigo text,
  ADD COLUMN IF NOT EXISTS categoria_mkt text,
  ADD COLUMN IF NOT EXISTS descricao_sap text,
  ADD COLUMN IF NOT EXISTS tecnologia text,
  ADD COLUMN IF NOT EXISTS data_fim_oferta text,
  ADD COLUMN IF NOT EXISTS preco_pre numeric,
  ADD COLUMN IF NOT EXISTS preco_base numeric,
  ADD COLUMN IF NOT EXISTS precos_planos jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS precos_trade_in jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS seguro_completo numeric,
  ADD COLUMN IF NOT EXISTS seguro_roubo_furto numeric,
  ADD COLUMN IF NOT EXISTS seguro_quebra numeric,
  ADD COLUMN IF NOT EXISTS price_version_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS devices_codigo_key ON public.devices(codigo);

ALTER TABLE public.accessories
  ADD COLUMN IF NOT EXISTS codigo text,
  ADD COLUMN IF NOT EXISTS categoria text,
  ADD COLUMN IF NOT EXISTS precos_planos jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS data_fim_oferta text;
CREATE UNIQUE INDEX IF NOT EXISTS accessories_codigo_key ON public.accessories(codigo);

ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS foco_oferta text,
  ADD COLUMN IF NOT EXISTS preco_nao_fidelizado numeric,
  ADD COLUMN IF NOT EXISTS preco_por_pessoa numeric,
  ADD COLUMN IF NOT EXISTS offer_map_version_id uuid;

CREATE TABLE public.price_table_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  arquivo text NOT NULL,
  data_inicio date,
  ativa boolean NOT NULL DEFAULT false,
  resumo jsonb NOT NULL DEFAULT '{}'::jsonb,
  dados jsonb NOT NULL DEFAULT '{}'::jsonb,
  criado_por uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_table_versions TO authenticated;
GRANT ALL ON public.price_table_versions TO service_role;
ALTER TABLE public.price_table_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "versoes leitura" ON public.price_table_versions FOR SELECT TO authenticated USING (true);
CREATE POLICY "versoes insert admin" ON public.price_table_versions FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "versoes update admin" ON public.price_table_versions FOR UPDATE TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "versoes delete admin" ON public.price_table_versions FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

CREATE TABLE public.offer_map_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  arquivo text NOT NULL,
  ativa boolean NOT NULL DEFAULT false,
  planos jsonb NOT NULL DEFAULT '[]'::jsonb,
  criado_por uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offer_map_versions TO authenticated;
GRANT ALL ON public.offer_map_versions TO service_role;
ALTER TABLE public.offer_map_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mapa leitura" ON public.offer_map_versions FOR SELECT TO authenticated USING (true);
CREATE POLICY "mapa insert admin" ON public.offer_map_versions FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "mapa update admin" ON public.offer_map_versions FOR UPDATE TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "mapa delete admin" ON public.offer_map_versions FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));