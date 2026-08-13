-- Plusieurs modèles de devis par projet et mise en page A4 libre/paginée.

ALTER TABLE public.quote_templates
  DROP CONSTRAINT IF EXISTS quote_templates_project_id_key;

ALTER TABLE public.quote_templates
  ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS design JSONB;

-- Le modèle historique devient le modèle par défaut de son projet.
UPDATE public.quote_templates SET is_default = TRUE WHERE design IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS quote_templates_one_default_per_project
  ON public.quote_templates(project_id)
  WHERE is_default = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS quote_templates_project_name_unique
  ON public.quote_templates(project_id, lower(name));

CREATE INDEX IF NOT EXISTS quote_templates_project_updated
  ON public.quote_templates(project_id, updated_at DESC);

ALTER TABLE public.devis
  ADD COLUMN IF NOT EXISTS quote_template_id UUID
  REFERENCES public.quote_templates(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.quote_template_set_default(
  p_project_id UUID,
  p_template_id UUID
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM quote_templates
    WHERE id = p_template_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Template introuvable pour ce projet';
  END IF;

  UPDATE quote_templates
  SET is_default = (id = p_template_id), updated_at = NOW()
  WHERE project_id = p_project_id;
END;
$$;

REVOKE ALL ON FUNCTION public.quote_template_set_default(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quote_template_set_default(UUID, UUID) TO service_role;
