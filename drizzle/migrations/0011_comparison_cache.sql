CREATE TABLE public.comparison_cache (
  chave text PRIMARY KEY,
  resultado jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.comparison_cache TO authenticated;
GRANT ALL ON public.comparison_cache TO service_role;
ALTER TABLE public.comparison_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Logados leem cache" ON public.comparison_cache FOR SELECT TO authenticated USING (true);
CREATE POLICY "Logados gravam cache" ON public.comparison_cache FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Logados atualizam cache" ON public.comparison_cache FOR UPDATE TO authenticated USING (true) WITH CHECK (true);