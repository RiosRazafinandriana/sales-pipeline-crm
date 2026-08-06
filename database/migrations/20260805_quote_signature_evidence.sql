-- Signature électronique interne des devis.
--
-- Remplace l'acceptation en un clic (POST /api/public/quotes/:token/accept) par
-- un processus de signature produisant un dossier de preuve opposable :
-- identification du signataire, intégrité du document, horodatage, journal
-- d'audit inaltérable.
--
-- Cadre visé : signature électronique simple renforcée (art. 1366 et 1367 al. 1
-- du Code civil). Pas de présomption de fiabilité, qui suppose une signature
-- qualifiée : la valeur probante repose sur le faisceau d'indices consigné ici.

-- =============================================================================
-- PROCESSUS DE SIGNATURE
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.quote_signatures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    devis_id UUID NOT NULL UNIQUE REFERENCES public.devis (id) ON DELETE CASCADE,
    -- `devis` ne porte pas de project_id (l'isolation passe par la jointure
    -- qualified_leads!inner(project_id)). On dénormalise ici pour ne pas avoir à
    -- joindre une table de preuve à chaque lecture.
    project_id UUID NOT NULL REFERENCES public.projects (id) ON DELETE CASCADE,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'identified', 'otp_sent', 'signed', 'refused', 'expired', 'legacy')),

    -- Identité déclarée par le signataire, figée au moment de la signature.
    signer_full_name TEXT NULL,
    signer_role TEXT NULL,
    signer_email TEXT NULL,
    signer_phone_last4 TEXT NULL,

    -- Consentement. `consent_text` conserve le texte exact affiché à l'écran :
    -- sans lui, impossible de prouver à quoi le signataire a consenti.
    consent_text TEXT NULL,
    handwritten_mention TEXT NULL,
    signature_image_path TEXT NULL,

    -- Intégrité : empreintes des trois documents de la chaîne probatoire.
    source_document_path TEXT NULL,
    source_document_sha256 TEXT NULL,
    signed_document_path TEXT NULL,
    signed_document_sha256 TEXT NULL,
    evidence_document_path TEXT NULL,
    evidence_document_sha256 TEXT NULL,

    -- Second facteur. Le code n'est jamais stocké en clair : bcrypt, comme les
    -- refresh tokens (auth.service.ts), le sel est embarqué dans le hash.
    otp_hash TEXT NULL,
    otp_expires_at TIMESTAMPTZ NULL,
    otp_attempts INT NOT NULL DEFAULT 0,
    otp_sent_count INT NOT NULL DEFAULT 0,
    otp_channel TEXT NULL CHECK (otp_channel IS NULL OR otp_channel IN ('email', 'sms')),

    -- Horodatage qualifié RFC 3161. Jeton stocké opaque : c'est lui la preuve,
    -- pas notre lecture de son contenu.
    signed_at TIMESTAMPTZ NULL,
    tsa_token TEXT NULL,
    tsa_authority TEXT NULL,
    tsa_generated_at TIMESTAMPTZ NULL,

    -- Ancre de la chaîne d'audit : hash du dernier événement journalisé.
    events_head_hash TEXT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quote_signatures_project_status
    ON public.quote_signatures USING BTREE (project_id, status);

-- =============================================================================
-- JOURNAL D'AUDIT CHAÎNÉ
-- =============================================================================

-- ON DELETE RESTRICT volontaire : on ne détruit pas une preuve en supprimant le
-- processus qui l'a produite. La purge éventuelle est un acte explicite.
CREATE TABLE IF NOT EXISTS public.quote_signature_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    signature_id UUID NOT NULL REFERENCES public.quote_signatures (id) ON DELETE RESTRICT,

    sequence INT NOT NULL,
    type TEXT NOT NULL CHECK (type IN (
        'link_generated',
        'email_sent',
        'document_viewed',
        'document_downloaded',
        'identity_declared',
        'otp_requested',
        'otp_failed',
        'otp_validated',
        'consent_given',
        'signature_applied',
        'evidence_sealed',
        'timestamped',
        'timestamp_skipped',
        'refused',
        'legacy_acceptance'
    )),

    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip INET NULL,
    user_agent TEXT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::JSONB,

    -- Chaînage : hash = sha256(sequence | type | occurred_at | ip | user_agent |
    -- canonical(payload) | previous_hash). Toute réécriture a posteriori d'un
    -- événement casse la chaîne de tous les suivants.
    previous_hash TEXT NOT NULL,
    hash TEXT NOT NULL,

    CONSTRAINT uq_quote_signature_events_sequence UNIQUE (signature_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_quote_signature_events_signature
    ON public.quote_signature_events USING BTREE (signature_id, sequence);

-- Append-only appliqué par la base, pas par convention. Le backend se connecte
-- avec la clé service_role qui contourne la RLS : un garde-fou applicatif ou une
-- policy RLS n'aurait aucun effet ici. Ce trigger est la seule garantie réelle.
CREATE OR REPLACE FUNCTION public.quote_signature_events_append_only()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION
        'quote_signature_events est append-only : % interdit sur une preuve de signature.',
        TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS quote_signature_events_no_rewrite ON public.quote_signature_events;
CREATE TRIGGER quote_signature_events_no_rewrite
BEFORE UPDATE OR DELETE ON public.quote_signature_events
FOR EACH ROW EXECUTE FUNCTION public.quote_signature_events_append_only();

-- =============================================================================
-- PLAFOND DE TENTATIVES OTP
-- =============================================================================

-- Incrément atomique. Un lire-puis-écrire côté application laisserait deux
-- requêtes concurrentes lire le même compteur et dépasser le plafond, ce qui
-- rendrait le nombre de tentatives sur un code à six chiffres non borné.
CREATE OR REPLACE FUNCTION public.increment_quote_signature_otp_attempts(
    p_signature_id UUID
)
RETURNS INT
LANGUAGE plpgsql
AS $$
DECLARE
    v_attempts INT;
BEGIN
    UPDATE public.quote_signatures
       SET otp_attempts = otp_attempts + 1,
           updated_at = NOW()
     WHERE id = p_signature_id
    RETURNING otp_attempts INTO v_attempts;

    IF v_attempts IS NULL THEN
        RAISE EXCEPTION 'Signature % introuvable.', p_signature_id
            USING ERRCODE = 'no_data_found';
    END IF;

    RETURN v_attempts;
END;
$$;

-- =============================================================================
-- SEUIL DE DURCISSEMENT PAR PROJET
-- =============================================================================

-- Au-delà de ce montant TTC : mention manuscrite et appel de confirmation
-- obligatoires, horodatage qualifié forcé. NULL = pas de durcissement.
ALTER TABLE public.quote_templates
    ADD COLUMN IF NOT EXISTS signature_strong_threshold_amount NUMERIC NULL
        CHECK (signature_strong_threshold_amount IS NULL OR signature_strong_threshold_amount >= 0);

-- =============================================================================
-- DATE D'ENVOI DU DEVIS
-- =============================================================================

-- `devis.sent_at` existe depuis l'origine et est lu par les KPI
-- (kpi.repository.ts), mais aucun code ne l'écrivait. Le passage du devis à
-- « envoyé » est le seul moment où l'information existe : on la pose ici, dans
-- la même transaction que le changement de statut.
--
-- Le reste du corps est identique à la version en place : seul le UPDATE sur
-- `devis` change.
CREATE OR REPLACE FUNCTION kanban_apply_transition(
    p_lead_id uuid,
    p_lead_status text,
    p_interactions jsonb,
    p_quote_id uuid DEFAULT NULL,
    p_quote_status text DEFAULT NULL,
    p_commercial_id uuid DEFAULT NULL,
    p_expected_version bigint DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_lead qualified_leads%ROWTYPE;
BEGIN
    SELECT * INTO v_lead
      FROM qualified_leads
     WHERE id = p_lead_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Lead introuvable' USING ERRCODE = 'P0002';
    END IF;
    IF p_expected_version IS NOT NULL AND v_lead.version <> p_expected_version THEN
        RAISE EXCEPTION 'Version du lead obsolète' USING ERRCODE = 'P0003';
    END IF;
    IF v_lead.treatment_commercial_id IS NOT NULL
       AND v_lead.treatment_expires_at > NOW()
       AND v_lead.treatment_commercial_id <> p_commercial_id THEN
        RAISE EXCEPTION 'Lead verrouillé par un autre commercial' USING ERRCODE = 'P0004';
    END IF;

    UPDATE qualified_leads
       SET lead_status = p_lead_status
     WHERE id = p_lead_id;

    IF jsonb_array_length(p_interactions) > 0 THEN
        INSERT INTO interactions (
            qualified_lead_id, commercial_id, devis_id, type, auteur_type,
            canal, contenu, date_planifiee, duree_appel, statut_communication
        )
        SELECT
            p_lead_id, i.commercial_id, i.devis_id, i.type, i.auteur_type,
            i.canal, i.contenu, i.date_planifiee, i.duree_appel, i.statut_communication
        FROM jsonb_to_recordset(p_interactions) AS i(
            commercial_id uuid,
            devis_id uuid,
            type text,
            auteur_type text,
            canal text,
            contenu text,
            date_planifiee timestamptz,
            duree_appel int,
            statut_communication text
        );
    END IF;

    IF p_quote_id IS NOT NULL AND p_quote_status IS NOT NULL THEN
        UPDATE devis
           SET devis_status = p_quote_status,
               -- COALESCE : un retour en arrière suivi d'un renvoi ne doit pas
               -- écraser la date du premier envoi.
               sent_at = CASE
                   WHEN p_quote_status = 'envoyé' THEN COALESCE(sent_at, NOW())
                   ELSE sent_at
               END
         WHERE id = p_quote_id
           AND qualified_lead_id = p_lead_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Devis introuvable pour ce lead' USING ERRCODE = 'P0002';
        END IF;
    END IF;
END;
$$;

-- =============================================================================
-- STOCKAGE
-- =============================================================================

-- Tracés de signature. Bucket dédié plutôt que réutilisation de `quote-assets` :
-- ce sont des pièces probatoires, dont la rétention et la suppression n'obéissent
-- pas aux mêmes règles que les images décoratives d'un devis.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('quote-signature-assets', 'quote-signature-assets', false, 2097152,
        ARRAY['image/png'])
ON CONFLICT (id) DO NOTHING;
