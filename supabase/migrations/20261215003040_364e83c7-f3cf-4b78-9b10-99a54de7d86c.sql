CREATE TABLE public.observacoes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  data date NOT NULL,
  colaborador_id uuid NULL,
  texto text NOT NULL CHECK (length(btrim(texto)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX observacoes_data_idx ON public.observacoes (data);
CREATE INDEX observacoes_colab_idx ON public.observacoes (colaborador_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.observacoes TO anon, authenticated;
GRANT ALL ON public.observacoes TO service_role;
ALTER TABLE public.observacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "acesso app observacoes" ON public.observacoes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER update_observacoes_updated_at BEFORE UPDATE ON public.observacoes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();