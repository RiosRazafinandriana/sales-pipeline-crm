-- Reset complet des leads de recette, sans toucher aux tables de référence.
-- Ordre important: interactions -> relances -> devis -> qualified_leads.

BEGIN;

-- 1. Suppression des interactions
DELETE FROM public.interactions
WHERE qualified_lead_id IN (
  SELECT id
  FROM public.qualified_leads
  WHERE project_id = (
    SELECT id
    FROM public.projects
    WHERE project_slug = 'celebrations-voyages'
    LIMIT 1
  )
);

-- 2. Suppression des relances
DELETE FROM public.relances
WHERE devis_id IN (
  SELECT d.id
  FROM public.devis d
  INNER JOIN public.qualified_leads ql ON ql.id = d.qualified_lead_id
  WHERE ql.project_id = (
    SELECT id
    FROM public.projects
    WHERE project_slug = 'celebrations-voyages'
    LIMIT 1
  )
);

-- 3. Suppression des devis
DELETE FROM public.devis
WHERE qualified_lead_id IN (
  SELECT id
  FROM public.qualified_leads
  WHERE project_id = (
    SELECT id
    FROM public.projects
    WHERE project_slug = 'celebrations-voyages'
    LIMIT 1
  )
);

-- 4. Reinitialisation des qualified_leads
UPDATE public.qualified_leads
SET
  lead_status = 'nouveau',
  scoring = COALESCE(scoring, 0),
  est_priorite = false,
  qualification_lead = COALESCE(qualification_lead, 'recette'),
  custom_fields_value = COALESCE(custom_fields_value, '{}'::jsonb)
WHERE project_id = (
  SELECT id
  FROM public.projects
  WHERE project_slug = 'celebrations-voyages'
  LIMIT 1
);

COMMIT;