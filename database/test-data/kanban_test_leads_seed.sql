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
),
seed_leads (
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
) AS (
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
),
inserted_leads AS (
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
    seed_leads.id,
    target_project.id,
    seed_leads.source,
    seed_leads.full_name,
    seed_leads.phone,
    seed_leads.email,
    seed_leads.qualification_lead,
    seed_leads.lead_status,
    seed_leads.scoring,
    seed_leads.est_priorite,
    seed_leads.custom_fields_value
  FROM seed_leads
  CROSS JOIN target_project
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.qualified_leads AS existing_lead
    WHERE existing_lead.project_id = target_project.id
      AND existing_lead.email = seed_leads.email
  )
  RETURNING id, project_id, full_name, lead_status
),
test_leads AS (
  SELECT id, project_id, full_name, lead_status
  FROM inserted_leads

  UNION ALL

  SELECT
    existing_lead.id,
    existing_lead.project_id,
    existing_lead.full_name,
    existing_lead.lead_status
  FROM public.qualified_leads AS existing_lead
  CROSS JOIN target_project
  INNER JOIN seed_leads ON seed_leads.email = existing_lead.email
  WHERE existing_lead.project_id = target_project.id
),
inserted_quotes AS (
  INSERT INTO public.devis (
    qualified_lead_id,
    devis_number,
    subject,
    amount_ht,
    tax_rate,
    tax_amount,
    amount_ttc,
    devise,
    devis_status,
    sent_at,
    valid_until,
    line_items
  )
  SELECT
    id,
    'REC-' || upper(substr(replace(id::text, '-', ''), 1, 12)),
    'Devis de recette - ' || full_name,
    1000,
    20,
    200,
    1200,
    'EUR',
    CASE lead_status
      WHEN 'a_relancer' THEN 'a_relancer'
      WHEN 'acquis' THEN 'payé'
      ELSE 'envoyé'
    END,
    NOW() - INTERVAL '3 days',
    NOW() + INTERVAL '27 days',
    '[{"label":"Prestation de recette","quantity":1,"unitPriceHt":1000,"totalHt":1000}]'::jsonb
  FROM test_leads
  WHERE lead_status IN ('devis_envoyé', 'a_repondu', 'a_relancer', 'acquis')
    AND NOT EXISTS (
      SELECT 1
      FROM public.devis AS existing_quote
      WHERE existing_quote.qualified_lead_id = test_leads.id
    )
  RETURNING qualified_lead_id, id AS devis_id, devis_status
)
SELECT
  leads.id,
  leads.project_id,
  leads.full_name,
  leads.lead_status,
  quotes.devis_id,
  quotes.devis_status
FROM test_leads AS leads
LEFT JOIN inserted_quotes AS quotes ON quotes.qualified_lead_id = leads.id
ORDER BY leads.full_name;
