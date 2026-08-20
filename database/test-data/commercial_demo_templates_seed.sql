-- Seed complementaire pour les captures des modeles et du studio de devis.
-- Projet cible: d55942e2-7122-4232-9317-830fffc53b9d

WITH target_project AS (
  SELECT 'd55942e2-7122-4232-9317-830fffc53b9d'::uuid AS id
),
demo_user AS (
  SELECT id
  FROM public.users
  WHERE email = 'demo@gmail.com'
  LIMIT 1
),
seed_services (
  name,
  description,
  unit_price_ht
) AS (
  VALUES
    ('Hébergements en hôtels et écolodges', '14 nuits en confort réel, sans campement', 700),
    ('Guide local privé et accompagnement', 'Repères culturels et présence terrain sur tout le circuit', 450),
    ('Transport privé et transferts', 'Véhicule et taxi-brousse organisés selon les étapes', 350),
    ('Itinéraire préparé et coordination', 'Parcours pensé selon les dates et le rythme du voyageur', 180),
    ('Visites et activités prévues', 'Baobabs, pistes rouges, villages et points de vue', 140),
    ('Repas selon programme', 'Petits-déjeuners inclus et repas selon les étapes', 100),
    ('Assistance 7j/7', 'Équipe joignable avant, pendant et après le voyage', 38.33)
),
inserted_services AS (
  INSERT INTO public.project_services (
    id,
    project_id,
    name,
    description,
    unit_price_ht,
    currency,
    is_active,
    created_by,
    updated_by
  )
  SELECT
    gen_random_uuid(),
    tp.id,
    s.name,
    s.description,
    s.unit_price_ht,
    'EUR',
    TRUE,
    du.id,
    du.id
  FROM seed_services s
  CROSS JOIN target_project tp
  LEFT JOIN demo_user du ON TRUE
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.project_services existing
    WHERE existing.project_id = tp.id
      AND lower(existing.name) = lower(s.name)
  )
  RETURNING id
),
inserted_quote_template AS (
  INSERT INTO public.quote_templates (
    id,
    project_id,
    name,
    issuer_name,
    issuer_address,
    issuer_email,
    issuer_phone,
    issuer_registration,
    default_subject,
    default_introduction,
    default_terms,
    footer_text,
    currency,
    default_tax_rate,
    validity_days,
    accent_color,
    is_default,
    design,
    default_line_items,
    logo_path,
    logo_mime_type,
    cover_image_path,
    signature_strong_threshold_amount,
    updated_by
  )
  SELECT
    gen_random_uuid(),
    tp.id,
    'Modèle Ouest sur mesure',
    'Celebrations Voyages',
    'Antananarivo, Madagascar',
    'ouest-sur-mesure@celebrations-voyages.local',
    '+261 34 11 22 33 44',
    'Référence fictive CV-OSM-2026',
    'Ouest sur mesure pour {{client}}',
    'Bonjour {{client}}, voici votre proposition personnalisée Celebrations Voyages.',
    'Devis valable 15 jours. Acompte à la confirmation puis solde avant le départ.',
    'Merci pour votre confiance dans Celebrations Voyages.',
    'EUR',
    20,
    30,
    '#0b6b4d',
    TRUE,
    '{
      "version": 1,
      "pages": [
        {
          "id": "cover",
          "name": "Couverture",
          "elements": []
        }
      ]
    }'::jsonb,
    jsonb_build_array(
      jsonb_build_object('description', 'Audit de cadrage', 'quantity', 1, 'unitPriceHt', 250),
      jsonb_build_object('description', 'Mise en page devis', 'quantity', 1, 'unitPriceHt', 180)
    ),
    NULL,
    NULL,
    NULL,
    1500,
    du.id
  FROM target_project tp
  LEFT JOIN demo_user du ON TRUE
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.quote_templates existing
    WHERE existing.project_id = tp.id
      AND lower(existing.name) = lower('Modèle Ouest sur mesure')
  )
  RETURNING id, project_id
),
quote_template_lookup AS (
  SELECT id, project_id FROM inserted_quote_template
  UNION ALL
  SELECT qt.id, qt.project_id
  FROM public.quote_templates qt
  INNER JOIN target_project tp ON tp.id = qt.project_id
  WHERE lower(qt.name) = lower('Modèle Ouest sur mesure')
  LIMIT 1
),
upsert_quote_mail_template AS (
  INSERT INTO public.mail_templates (
    id,
    project_id,
    template_kind,
    name,
    subject,
    html_content,
    text_content,
    variable_definitions,
    updated_by
  )
  SELECT
    gen_random_uuid(),
    tp.id,
    'quote',
    'Mail devis principal',
    'Votre devis {{quote_number}}',
    '<p>Bonjour {{client_name}},</p><p>Votre devis {{quote_number}} est prêt.</p><p><a href="{{public_url}}">Consulter le devis</a></p>',
    'Bonjour {{client_name}}, votre devis {{quote_number}} est prêt. Consulter: {{public_url}}',
    '[
      {"key":"client_name","label":"Nom du client","type":"text","required":true,"defaultValue":""},
      {"key":"quote_number","label":"Numero du devis","type":"text","required":true,"defaultValue":""},
      {"key":"public_url","label":"Lien du devis","type":"url","required":true,"defaultValue":""}
    ]'::jsonb,
    du.id
  FROM target_project tp
  LEFT JOIN demo_user du ON TRUE
  ON CONFLICT (project_id, template_kind) DO UPDATE
  SET
    name = EXCLUDED.name,
    subject = EXCLUDED.subject,
    html_content = EXCLUDED.html_content,
    text_content = EXCLUDED.text_content,
    variable_definitions = EXCLUDED.variable_definitions,
    updated_by = EXCLUDED.updated_by,
    updated_at = NOW()
  RETURNING id
),
upsert_followup_mail_template AS (
  INSERT INTO public.mail_templates (
    id,
    project_id,
    template_kind,
    name,
    subject,
    html_content,
    text_content,
    variable_definitions,
    updated_by
  )
  SELECT
    gen_random_uuid(),
    tp.id,
    'followup',
    'Mail relance principal',
    'Avez-vous consulté le devis {{quote_number}} ?',
    '<p>Bonjour {{client_name}},</p><p>Je me permets de revenir vers vous au sujet du devis {{quote_number}}.</p><p><a href="{{public_url}}">Ouvrir le devis</a></p>',
    'Bonjour {{client_name}}, je me permets de revenir vers vous au sujet du devis {{quote_number}}. Ouvrir: {{public_url}}',
    '[
      {"key":"client_name","label":"Nom du client","type":"text","required":true,"defaultValue":""},
      {"key":"quote_number","label":"Numero du devis","type":"text","required":true,"defaultValue":""},
      {"key":"public_url","label":"Lien du devis","type":"url","required":true,"defaultValue":""}
    ]'::jsonb,
    du.id
  FROM target_project tp
  LEFT JOIN demo_user du ON TRUE
  ON CONFLICT (project_id, template_kind) DO UPDATE
  SET
    name = EXCLUDED.name,
    subject = EXCLUDED.subject,
    html_content = EXCLUDED.html_content,
    text_content = EXCLUDED.text_content,
    variable_definitions = EXCLUDED.variable_definitions,
    updated_by = EXCLUDED.updated_by,
    updated_at = NOW()
  RETURNING id
)
SELECT
  (SELECT id FROM quote_template_lookup) AS quote_template_id,
  (SELECT COUNT(*) FROM inserted_services) AS services_seeded,
  (SELECT COUNT(*) FROM upsert_quote_mail_template) AS quote_mail_templates_upserted,
  (SELECT COUNT(*) FROM upsert_followup_mail_template) AS followup_mail_templates_upserted;
