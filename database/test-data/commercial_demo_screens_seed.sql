-- Seed minimal pour remplir uniquement les leads du projet demande.
-- Projet cible: d55942e2-7122-4232-9317-830fffc53b9d

WITH target_project AS (
  SELECT 'd55942e2-7122-4232-9317-830fffc53b9d'::uuid AS id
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
  custom_fields_value,
  created_at
) AS (
  VALUES
    ('a1111111-1111-1111-1111-111111111111'::uuid, 'web', 'Aina Raharison', '+261330100001', 'aina.raharison@test.local', 'chaud', 'nouveau', 18, false, '{"destination":"Ouest de Madagascar","type_voyage":"sur_mesure","budget":"1800-2500 EUR"}'::jsonb, NOW() - INTERVAL '10 days'),
    ('a1111111-1111-1111-1111-111111111112'::uuid, 'brochure', 'Miora Randrianarisoa', '+261330100002', 'miora.randrianarisoa@test.local', 'chaud', 'en_qualification', 32, false, '{"destination":"Ouest de Madagascar","interet":"baobabs","duree":"15 jours"}'::jsonb, NOW() - INTERVAL '8 days'),
    ('a1111111-1111-1111-1111-111111111113'::uuid, 'web', 'Hery Rasoanaivo', '+261330100003', 'hery.rasoanaivo@test.local', 'chaud', 'devis_a_envoyer', 64, true, '{"destination":"Ouest de Madagascar","interet":"hotel_ecolodge","voyageurs":2}'::jsonb, NOW() - INTERVAL '7 days'),
    ('a1111111-1111-1111-1111-111111111114'::uuid, 'referral', 'Tiana Rakotoarivelo', '+261330100004', 'tiana.rakotoarivelo@test.local', 'tiede', 'a_recontacter', 41, false, '{"destination":"Madagascar","delai":"ce trimestre","canal":"recommandation"}'::jsonb, NOW() - INTERVAL '12 days'),
    ('a1111111-1111-1111-1111-111111111115'::uuid, 'web', 'Sarah Andriamampionona', '+261330100005', 'sarah.andriamampionona@test.local', 'chaud', 'devis_envoyé', 76, true, '{"destination":"Ouest de Madagascar","interet":"road_trip","acompte":"50%"}'::jsonb, NOW() - INTERVAL '6 days'),
    ('a1111111-1111-1111-1111-111111111116'::uuid, 'web', 'Lova Rakotomavo', '+261330100006', 'lova.rakotomavo@test.local', 'chaud', 'a_repondu', 81, true, '{"destination":"Ouest de Madagascar","interet":"couchers_de_soleil","option":"version premium"}'::jsonb, NOW() - INTERVAL '5 days'),
    ('a1111111-1111-1111-1111-111111111117'::uuid, 'whatsapp', 'Mickael Ravelonanosy', '+261330100007', 'mickael.ravelonanosy@test.local', 'chaud', 'a_relancer', 88, true, '{"destination":"Ouest de Madagascar","priorite":"haute","relance":"J+2"}'::jsonb, NOW() - INTERVAL '4 days'),
    ('a1111111-1111-1111-1111-111111111118'::uuid, 'web', 'Anita Rakotomalala', '+261330100008', 'anita.rakotomalala@test.local', 'chaud', 'acquis', 94, true, '{"destination":"Ouest de Madagascar","contrat":"signe","statut":"confirme"}'::jsonb, NOW() - INTERVAL '15 days'),
    ('a1111111-1111-1111-1111-111111111119'::uuid, 'web', 'Feno Ramiaramanana', '+261330100009', 'feno.ramiaramanana@test.local', 'froid', 'perdu', 11, false, '{"destination":"Ouest de Madagascar","motif":"budget","commentaire":"hors budget"}'::jsonb, NOW() - INTERVAL '20 days'),
    ('a1111111-1111-1111-1111-111111111120'::uuid, 'event', 'Noella Rakoto', '+261330100010', 'noella.rakoto@test.local', 'chaud', 'nouveau', 26, false, '{"destination":"Ouest de Madagascar","source_detail":"Salon tourisme","interet":"info"}'::jsonb, NOW() - INTERVAL '2 days'),
    ('a1111111-1111-1111-1111-111111111121'::uuid, 'email', 'Tojo Andrianasolo', '+261330100011', 'tojo.andrianasolo@test.local', 'tiede', 'en_qualification', 35, false, '{"destination":"Ouest de Madagascar","budget":"2000 EUR","duree":"12 jours"}'::jsonb, NOW() - INTERVAL '9 days'),
    ('a1111111-1111-1111-1111-111111111122'::uuid, 'web', 'Vero Rakotoarisoa', '+261330100012', 'vero.rakotoarisoa@test.local', 'chaud', 'devis_a_envoyer', 58, true, '{"destination":"Ouest de Madagascar","interet":"guide_prive","voyageurs":3}'::jsonb, NOW() - INTERVAL '11 days')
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
  custom_fields_value,
  created_at,
  updated_at,
  version,
  treatment_commercial_id,
  treatment_started_at,
  treatment_expires_at
)
SELECT
  sl.id,
  tp.id,
  sl.source,
  sl.full_name,
  sl.phone,
  sl.email,
  sl.qualification_lead,
  sl.lead_status,
  sl.scoring,
  sl.est_priorite,
  sl.custom_fields_value,
  sl.created_at,
  sl.created_at,
  1,
  NULL,
  NULL,
  NULL
FROM seed_leads sl
CROSS JOIN target_project tp
WHERE NOT EXISTS (
  SELECT 1
  FROM public.qualified_leads existing
  WHERE existing.project_id = tp.id
    AND existing.email = sl.email
)
ORDER BY sl.created_at DESC;

