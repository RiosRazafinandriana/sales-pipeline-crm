-- Donnees minimales pour faire apparaître une relance "À valider"
-- sur le projet d55942e2-7122-4232-9317-830fffc53b9d.

WITH target_project AS (
  SELECT 'd55942e2-7122-4232-9317-830fffc53b9d'::uuid AS id
),
target_lead AS (
  SELECT id, project_id, full_name, email
  FROM public.qualified_leads
  WHERE project_id = (SELECT id FROM target_project)
    AND email = 'hery.rasoanaivo@test.local'
  LIMIT 1
),
inserted_quote AS (
  INSERT INTO public.devis (
    id,
    qualified_lead_id,
    devis_number,
    subject,
    amount_ht,
    tax_rate,
    tax_amount,
    amount_ttc,
    devise,
    devis_status,
    paid_amount,
    payment_status,
    sent_at,
    valid_until,
    pdf_url,
    document_path,
    line_items,
    created_at,
    updated_at
  )
  SELECT
    'b1111111-1111-1111-1111-111111111111'::uuid,
    tl.id,
    'OSM-1511-HR',
    'Ouest sur mesure - Proposition personnalisée',
    1958.33,
    20,
    391.67,
    2350,
    'EUR',
    'envoyé',
    0,
    'unpaid',
    NOW() - INTERVAL '2 days',
    NOW() + INTERVAL '28 days',
    '/api/commercial/quotes/b1111111-1111-1111-1111-111111111111/document',
    'celebrations-voyages/quote-b1111111-1111-1111-1111-111111111111.pdf',
    '[
      {"description":"Hébergements en hôtels et écolodges","quantity":1,"unitPriceHt":700},
      {"description":"Guide local privé et accompagnement","quantity":1,"unitPriceHt":450},
      {"description":"Transport privé et transferts","quantity":1,"unitPriceHt":350},
      {"description":"Itinéraire préparé et coordination","quantity":1,"unitPriceHt":180},
      {"description":"Visites et activités prévues","quantity":1,"unitPriceHt":140},
      {"description":"Repas selon programme","quantity":1,"unitPriceHt":100},
      {"description":"Assistance 7j/7","quantity":1,"unitPriceHt":38.33}
    ]'::jsonb,
    NOW() - INTERVAL '2 days',
    NOW() - INTERVAL '1 day'
  FROM target_lead tl
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.devis d
    WHERE d.id = 'b1111111-1111-1111-1111-111111111111'::uuid
  )
  RETURNING id, qualified_lead_id
),
updated_lead AS (
  UPDATE public.qualified_leads ql
  SET lead_status = 'devis_envoyé',
      est_priorite = TRUE,
      scoring = GREATEST(COALESCE(ql.scoring, 0), 64),
      updated_at = NOW()
  WHERE ql.id = (SELECT id FROM target_lead)
  RETURNING id
),
inserted_follow_up AS (
  INSERT INTO public.relances (
    id,
    project_id,
    devis_id,
    step_label,
    delay_days,
    scheduled_at,
    status,
    validated_by,
    validated_at,
    sent_at,
    skipped_at,
    skip_reason,
    last_error,
    attempt_count,
    created_at,
    updated_at
  )
  SELECT
    'c1111111-1111-1111-1111-111111111111'::uuid,
    (SELECT id FROM target_project),
    iq.id,
    'Relance Ouest J+2',
    2,
    NOW() - INTERVAL '30 minutes',
    'pending_approval',
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    1,
    NOW() - INTERVAL '1 hour',
    NOW() - INTERVAL '30 minutes'
  FROM inserted_quote iq
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.relances r
    WHERE r.id = 'c1111111-1111-1111-1111-111111111111'::uuid
  )
  RETURNING id
)
SELECT
  (SELECT full_name FROM target_lead) AS lead_name,
  (SELECT devis_number FROM public.devis WHERE id = 'b1111111-1111-1111-1111-111111111111'::uuid) AS quote_number,
  (SELECT status FROM public.relances WHERE id = 'c1111111-1111-1111-1111-111111111111'::uuid) AS follow_up_status;

