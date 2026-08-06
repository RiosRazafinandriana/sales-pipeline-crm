-- Modèles e-mail par projet et variables personnalisables à renseigner avant envoi.
CREATE TABLE IF NOT EXISTS public.mail_templates (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  template_kind TEXT NOT NULL CHECK (template_kind IN ('quote', 'followup')),
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  html_content TEXT NOT NULL,
  text_content TEXT,
  variable_definitions JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT mail_templates_project_kind_unique UNIQUE (project_id, template_kind)
);

ALTER TABLE public.mail_templates
  ADD COLUMN IF NOT EXISTS variable_definitions JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.mail_templates
SET variable_definitions = '[]'::jsonb
WHERE variable_definitions IS NULL;
