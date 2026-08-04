-- Identité visuelle des modèles et catalogue de prestations par projet.
ALTER TABLE public.quote_templates
    ADD COLUMN IF NOT EXISTS logo_path TEXT NULL,
    ADD COLUMN IF NOT EXISTS cover_image_path TEXT NULL;

CREATE TABLE IF NOT EXISTS public.project_services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT NULL,
    unit_price_ht NUMERIC NOT NULL CHECK (unit_price_ht >= 0),
    currency TEXT NOT NULL DEFAULT 'EUR',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NULL REFERENCES public.users (id) ON DELETE SET NULL,
    updated_by UUID NULL REFERENCES public.users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_services_project_active
    ON public.project_services (project_id, is_active);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'quote-template-assets',
    'quote-template-assets',
    false,
    5242880,
    ARRAY['image/png', 'image/jpeg']
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
