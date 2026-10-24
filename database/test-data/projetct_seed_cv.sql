INSERT INTO projects (
    account_id,
    project_name,
    project_slug,
    status,
    custom_fields,
    created_at,
    calling_mode
)
VALUES (
    'd6194d59-66df-4e49-8d7f-f7738a4cc487',
    'Célébrations Voyages',
    'cvm',
    'active',
    '{"nb_personnes": "", "depart_prevue": "", "duree_du_sejour": null}'::jsonb,
    '2026-07-18 07:12:32.349857+00',
    'browser_recording'
);