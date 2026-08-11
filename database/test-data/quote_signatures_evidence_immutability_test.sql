-- Test de régression du trigger `quote_signatures_evidence_no_rewrite`
-- (migration 20260811_quote_signatures_evidence_immutability.sql).
--
-- Vérifie que le refus de réécriture est bien appliqué par la base et non par
-- convention applicative : les requêtes ci-dessous passent par la même clé
-- service_role que le backend, celle qui contourne la RLS.
--
-- Usage : psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 \
--           -f database/test-data/quote_signatures_evidence_immutability_test.sql
--
-- Le script est intégralement encadré par BEGIN/ROLLBACK : il ne laisse aucune
-- ligne derrière lui, y compris en cas d'échec avec ON_ERROR_STOP.

BEGIN;

-- ---------------------------------------------------------------------------
-- Fixtures : la chaîne complète, du compte jusqu'au processus de signature.
-- ---------------------------------------------------------------------------

INSERT INTO roles (role_name) VALUES ('test_immutability_role')
ON CONFLICT (role_name) DO NOTHING;

INSERT INTO users (id, email, password_hash, role_id)
VALUES (
    '00000000-0000-4000-a000-0000000000f1',
    'immutability-test@example.invalid',
    'x',
    (SELECT id FROM roles WHERE role_name = 'test_immutability_role')
);

INSERT INTO client_accounts (id, account_name)
VALUES ('00000000-0000-4000-a000-0000000000f1', 'Compte de test immuabilite');

INSERT INTO projects (id, account_id, project_name, project_slug)
VALUES (
    '00000000-0000-4000-a000-0000000000f2',
    '00000000-0000-4000-a000-0000000000f1',
    'Projet de test immuabilite',
    'projet-test-immuabilite'
);

INSERT INTO qualified_leads (id, project_id)
VALUES (
    '00000000-0000-4000-a000-0000000000f3',
    '00000000-0000-4000-a000-0000000000f2'
);

INSERT INTO devis (id, qualified_lead_id, devis_number)
VALUES (
    '00000000-0000-4000-a000-0000000000f4',
    '00000000-0000-4000-a000-0000000000f3',
    'DEV-TEST-IMMUTABILITY'
);

INSERT INTO quote_signatures (id, devis_id, project_id, status)
VALUES (
    '00000000-0000-4000-a000-0000000000f5',
    '00000000-0000-4000-a000-0000000000f4',
    '00000000-0000-4000-a000-0000000000f2',
    'identified'
);

-- ---------------------------------------------------------------------------
-- Assertions
-- ---------------------------------------------------------------------------

DO $$
DECLARE
    v_signature UUID := '00000000-0000-4000-a000-0000000000f5';
    v_raised BOOLEAN;
BEGIN
    -- 1. confirm() : première écriture de l'empreinte source, dans le même
    --    UPDATE que le passage au statut 'signed'. Doit passer.
    UPDATE quote_signatures
       SET status = 'signed',
           source_document_path = 'lead/devis/devis.pdf',
           source_document_sha256 = repeat('a', 64),
           signed_at = NOW()
     WHERE id = v_signature;

    -- 2. seal() : second UPDATE, statut déjà 'signed'. Doit passer aussi, sinon
    --    aucune signature n'irait jamais au bout.
    UPDATE quote_signatures
       SET signed_document_path = 'lead/devis/signe.pdf',
           signed_document_sha256 = repeat('b', 64),
           evidence_document_path = 'lead/devis/preuve.pdf',
           evidence_document_sha256 = repeat('c', 64)
     WHERE id = v_signature;

    -- 3. Réécriture de l'empreinte source : doit être refusée par la base.
    v_raised := FALSE;
    BEGIN
        UPDATE quote_signatures
           SET source_document_sha256 = repeat('9', 64)
         WHERE id = v_signature;
    EXCEPTION WHEN restrict_violation THEN
        v_raised := TRUE;
    END;
    IF NOT v_raised THEN
        RAISE EXCEPTION 'ECHEC : source_document_sha256 a pu etre reecrit.';
    END IF;

    -- 4. Réécriture de l'empreinte du document signé : refusée.
    v_raised := FALSE;
    BEGIN
        UPDATE quote_signatures
           SET signed_document_sha256 = repeat('9', 64)
         WHERE id = v_signature;
    EXCEPTION WHEN restrict_violation THEN
        v_raised := TRUE;
    END;
    IF NOT v_raised THEN
        RAISE EXCEPTION 'ECHEC : signed_document_sha256 a pu etre reecrit.';
    END IF;

    -- 5. Repointage du chemin du document signé : refusé au même titre, sinon
    --    l'empreinte intacte couvrirait un fichier substitué.
    v_raised := FALSE;
    BEGIN
        UPDATE quote_signatures
           SET signed_document_path = 'lead/devis/autre.pdf'
         WHERE id = v_signature;
    EXCEPTION WHEN restrict_violation THEN
        v_raised := TRUE;
    END;
    IF NOT v_raised THEN
        RAISE EXCEPTION 'ECHEC : signed_document_path a pu etre repointe.';
    END IF;

    -- 6. Réécriture de l'empreinte du dossier de preuve : refusée.
    v_raised := FALSE;
    BEGIN
        UPDATE quote_signatures
           SET evidence_document_sha256 = repeat('9', 64)
         WHERE id = v_signature;
    EXCEPTION WHEN restrict_violation THEN
        v_raised := TRUE;
    END;
    IF NOT v_raised THEN
        RAISE EXCEPTION 'ECHEC : evidence_document_sha256 a pu etre reecrit.';
    END IF;

    -- 7. Réécriture à l'identique : tolérée, un rejeu ne doit pas casser.
    UPDATE quote_signatures
       SET signed_document_sha256 = repeat('b', 64)
     WHERE id = v_signature;

    -- 8. Les colonnes hors périmètre restent modifiables après signature :
    --    le compteur d'OTP et l'ancre de chaîne continuent d'être écrits.
    UPDATE quote_signatures
       SET otp_attempts = otp_attempts + 1,
           events_head_hash = repeat('d', 64)
     WHERE id = v_signature;

    RAISE NOTICE 'OK : les 6 colonnes probatoires sont scellees, le scellement en deux temps passe.';
END;
$$;

ROLLBACK;
