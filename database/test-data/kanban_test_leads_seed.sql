-- Seed de recette pour les tests du kanban commercial.
-- Le projet CVM est résolu depuis la table projects de la base courante.
-- Exécuter ce fichier seul dans l'éditeur SQL Supabase.

WITH target_project AS (
  SELECT id
  FROM public.projects
  WHERE project_slug ILIKE '%cvm%'
     OR project_slug ILIKE '%celebrations-voyages%'
     OR project_name ILIKE '%Célébrations Voyages%'
     OR project_name ILIKE '%Celebrations Voyages%'
  ORDER BY
    CASE
      WHEN project_slug ILIKE '%cvm%' THEN 0
      WHEN project_name ILIKE '%Célébrations Voyages%' THEN 1
      ELSE 2
    END
  LIMIT 1
)
INSERT INTO public.qualified_leads (
  id,
  project_id,
  source,
  full_name,
  phone,
  email,
  qualification_lead,
  lead_status,
  scoring,
  est_priorite,
  custom_fields_value
)
SELECT
  v.id,
  target_project.id,
  v.source,
  v.full_name,
  v.phone,
  v.email,
  v.qualification_lead,
  v.lead_status,
  v.scoring,
  v.est_priorite,
  v.custom_fields_value
FROM (
  VALUES
    (gen_random_uuid(), 'web', 'Amina Rakoto', '+261330000001', 'amina.rakoto@test.local', 'recette', 'nouveau', 12, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Mickael Randri', '+261330000002', 'mickael.randri@test.local', 'recette', 'en_qualification', 24, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Liva Andriaman', '+261330000003', 'liva.andriaman@test.local', 'recette', 'devis_a_envoyer', 36, true, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Soa Rabearivelo', '+261330000004', 'soa.rabearivelo@test.local', 'recette', 'a_recontacter', 48, true, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Nina Rasoanaivo', '+261330000005', 'nina.rasoanaivo@test.local', 'recette', 'devis_envoyé', 55, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Hery Rajaonary', '+261330000006', 'hery.rajaonary@test.local', 'recette', 'a_repondu', 67, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Fetra Rakotomalala', '+261330000007', 'fetra.rakotomalala@test.local', 'recette', 'a_relancer', 74, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Mira Razafimahery', '+261330000008', 'mira.razafimahery@test.local', 'recette', 'acquis', 88, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Tiana Razafindrakoto', '+261330000009', 'tiana.razafindrakoto@test.local', 'recette', 'perdu', 91, false, '{"campagne":"recette"}'::jsonb),
    (gen_random_uuid(), 'web', 'Noella Randriamanga', '+261330000010', 'noella.randriamanga@test.local', 'recette', 'nouveau', 15, false, '{"campagne":"recette","variant":"relance"}'::jsonb)
) AS v(
  id,
  source,
  full_name,
  phone,
  email,
  qualification_lead,
  lead_status,
  scoring,
  est_priorite,
  custom_fields_value
)
CROSS JOIN target_project
RETURNING id, project_id, full_name, lead_status;
