BEGIN;

CREATE TABLE IF NOT EXISTS public.quote_templates (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    project_id UUID NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    issuer_name TEXT NOT NULL,
    issuer_address TEXT NOT NULL,
    issuer_email TEXT NOT NULL,
    issuer_phone TEXT NOT NULL,
    issuer_registration TEXT,
    default_subject TEXT NOT NULL,
    default_introduction TEXT,
    default_terms TEXT,
    footer_text TEXT,
    currency TEXT NOT NULL DEFAULT 'EUR',
    default_tax_rate NUMERIC NOT NULL DEFAULT 20
        CHECK (default_tax_rate BETWEEN 0 AND 100),
    validity_days INTEGER NOT NULL DEFAULT 30
        CHECK (validity_days BETWEEN 1 AND 365),
    accent_color TEXT NOT NULL DEFAULT '#1F7A5C',
    default_line_items JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.quote_templates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.devis
    ADD COLUMN IF NOT EXISTS subject TEXT,
    ADD COLUMN IF NOT EXISTS tax_rate NUMERIC,
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC,
    ADD COLUMN IF NOT EXISTS valid_until TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS document_path TEXT,
    ADD COLUMN IF NOT EXISTS line_items JSONB,
    ADD COLUMN IF NOT EXISTS template_snapshot JSONB,
    ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_quote_templates_project
    ON public.quote_templates(project_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_devis_generated_draft_per_lead
    ON public.devis(qualified_lead_id)
    WHERE devis_status = 'brouillon' AND document_path IS NOT NULL;

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'quote-documents',
    'quote-documents',
    false,
    10485760,
    ARRAY['application/pdf']
)
ON CONFLICT (id) DO NOTHING;

COMMIT;
