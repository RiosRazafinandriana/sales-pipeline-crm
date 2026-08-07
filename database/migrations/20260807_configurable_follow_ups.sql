-- Relances semi-automatiques configurables par projet.
-- Les délais fixes J+1/J+3/J+7 disparaissent au profit d'étapes ordonnées.

CREATE TABLE IF NOT EXISTS "follow_up_policies" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL UNIQUE REFERENCES "projects"("id") ON DELETE CASCADE,
    "is_active" BOOLEAN NOT NULL DEFAULT FALSE,
    "approval_required" BOOLEAN NOT NULL DEFAULT TRUE CHECK ("approval_required"),
    "send_time" TIME NOT NULL DEFAULT '09:00',
    "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris',
    "updated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "follow_up_policy_steps" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "policy_id" UUID NOT NULL REFERENCES "follow_up_policies"("id") ON DELETE CASCADE,
    "position" INTEGER NOT NULL CHECK ("position" > 0),
    "delay_days" INTEGER NOT NULL CHECK ("delay_days" BETWEEN 1 AND 365),
    "label" TEXT NOT NULL CHECK (char_length(trim("label")) BETWEEN 1 AND 80),
    "is_active" BOOLEAN NOT NULL DEFAULT TRUE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT "follow_up_steps_policy_position_unique" UNIQUE ("policy_id", "position"),
    CONSTRAINT "follow_up_steps_policy_delay_unique" UNIQUE ("policy_id", "delay_days")
);

ALTER TABLE "relances"
    ADD COLUMN IF NOT EXISTS "project_id" UUID REFERENCES "projects"("id") ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS "policy_id" UUID REFERENCES "follow_up_policies"("id") ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS "policy_step_id" UUID REFERENCES "follow_up_policy_steps"("id") ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS "step_label" TEXT,
    ADD COLUMN IF NOT EXISTS "delay_days" INTEGER,
    ADD COLUMN IF NOT EXISTS "scheduled_at" TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS "status" TEXT,
    ADD COLUMN IF NOT EXISTS "validated_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS "validated_at" TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS "sent_at" TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS "skipped_at" TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS "skip_reason" TEXT,
    ADD COLUMN IF NOT EXISTS "last_error" TEXT,
    ADD COLUMN IF NOT EXISTS "attempt_count" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Préserve les anciennes relances avant de supprimer leur vocabulaire fixe.
-- Le bloc conditionnel permet aussi de rejouer le fichier sans référencer une
-- colonne historique déjà supprimée.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'relances'
           AND column_name = 'type_relance'
    ) THEN
        EXECUTE $migration$
            UPDATE "relances" r
            SET "project_id" = ql."project_id",
                "step_label" = COALESCE(NULLIF(r."type_relance", ''), 'Relance historique'),
                "delay_days" = CASE r."type_relance"
                    WHEN 'J+1' THEN 1 WHEN 'J+3' THEN 3 WHEN 'J+7' THEN 7 ELSE NULL END,
                "scheduled_at" = COALESCE(r."date_envoi", r."created_at"),
                "sent_at" = CASE WHEN r."statut_relance" IN ('validé', 'valide', 'sent')
                    THEN COALESCE(r."date_envoi", r."created_at") ELSE NULL END,
                "status" = CASE WHEN r."statut_relance" IN ('validé', 'valide', 'sent')
                    THEN 'sent' ELSE 'pending_approval' END
            FROM "devis" d
            JOIN "qualified_leads" ql ON ql."id" = d."qualified_lead_id"
            WHERE d."id" = r."devis_id"
              AND (r."project_id" IS NULL OR r."status" IS NULL)
        $migration$;
    END IF;
END;
$$;

ALTER TABLE "relances"
    ALTER COLUMN "project_id" SET NOT NULL,
    ALTER COLUMN "step_label" SET NOT NULL,
    ALTER COLUMN "scheduled_at" SET NOT NULL,
    ALTER COLUMN "status" SET NOT NULL,
    ALTER COLUMN "status" SET DEFAULT 'scheduled';

ALTER TABLE "relances"
    DROP COLUMN IF EXISTS "type_relance",
    DROP COLUMN IF EXISTS "statut_relance",
    DROP COLUMN IF EXISTS "date_envoi";

ALTER TABLE "relances" DROP CONSTRAINT IF EXISTS "relances_status_check";
ALTER TABLE "relances" ADD CONSTRAINT "relances_status_check" CHECK (
    "status" IN ('scheduled', 'pending_approval', 'sending', 'sent', 'skipped', 'cancelled')
);

CREATE UNIQUE INDEX IF NOT EXISTS "relances_quote_step_unique"
    ON "relances" ("devis_id", "policy_step_id")
    WHERE "policy_step_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "relances_project_status_scheduled_idx"
    ON "relances" ("project_id", "status", "scheduled_at");
CREATE INDEX IF NOT EXISTS "follow_up_steps_policy_position_idx"
    ON "follow_up_policy_steps" ("policy_id", "position");

-- Les devis envoyés avant l'écriture systématique de `sent_at` doivent entrer
-- eux aussi dans le plan dès que celui-ci est activé.
UPDATE "devis"
SET "sent_at" = COALESCE("sent_at", "updated_at", "created_at")
WHERE "sent_at" IS NULL
  AND "devis_status" = 'envoyé';

CREATE OR REPLACE FUNCTION follow_up_replace_policy(
    p_project_id UUID,
    p_is_active BOOLEAN,
    p_send_time TIME,
    p_timezone TEXT,
    p_steps JSONB,
    p_user_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_policy_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = p_timezone) THEN
        RAISE EXCEPTION 'Fuseau horaire invalide' USING ERRCODE = '22023';
    END IF;
    IF p_is_active AND jsonb_array_length(p_steps) = 0 THEN
        RAISE EXCEPTION 'Une politique active doit contenir au moins une étape' USING ERRCODE = '22023';
    END IF;

    INSERT INTO follow_up_policies (
        project_id, is_active, approval_required, send_time, timezone, updated_by
    ) VALUES (
        p_project_id, p_is_active, TRUE, p_send_time, p_timezone, p_user_id
    )
    ON CONFLICT (project_id) DO UPDATE SET
        is_active = EXCLUDED.is_active,
        send_time = EXCLUDED.send_time,
        timezone = EXCLUDED.timezone,
        updated_by = EXCLUDED.updated_by,
        updated_at = NOW()
    RETURNING id INTO v_policy_id;

    -- Les occurrences déjà envoyées restent auditées. Les autres seront
    -- recalculées depuis le nouveau plan.
    UPDATE relances
       SET status = 'cancelled',
           skip_reason = 'Plan de relance reconfiguré',
           updated_at = NOW()
     WHERE policy_id = v_policy_id
       AND status IN ('scheduled', 'pending_approval', 'sending');

    DELETE FROM follow_up_policy_steps WHERE policy_id = v_policy_id;

    INSERT INTO follow_up_policy_steps (policy_id, position, delay_days, label, is_active)
    SELECT v_policy_id, step.position, step.delay_days, trim(step.label), TRUE
      FROM jsonb_to_recordset(p_steps) AS step(position INTEGER, delay_days INTEGER, label TEXT)
     ORDER BY step.position;

    RETURN v_policy_id;
END;
$$;

CREATE OR REPLACE FUNCTION follow_up_refresh_queue()
RETURNS TABLE (follow_up_id UUID, lead_id UUID, quote_id UUID)
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    INSERT INTO relances (
        project_id, devis_id, policy_id, policy_step_id, step_label,
        delay_days, scheduled_at, status
    )
    SELECT
        ql.project_id,
        d.id,
        p.id,
        s.id,
        s.label,
        s.delay_days,
        (
            date_trunc('day', d.sent_at AT TIME ZONE p.timezone)
            + make_interval(days => s.delay_days)
            + (p.send_time - TIME '00:00')
        ) AT TIME ZONE p.timezone,
        'scheduled'
    FROM devis d
    JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
    JOIN follow_up_policies p ON p.project_id = ql.project_id AND p.is_active
    JOIN follow_up_policy_steps s ON s.policy_id = p.id AND s.is_active
    WHERE d.sent_at IS NOT NULL
      AND d.devis_status = 'envoyé'
      AND ql.lead_status IN ('devis_envoyé', 'a_relancer')
    ON CONFLICT (devis_id, policy_step_id) WHERE policy_step_id IS NOT NULL
    DO NOTHING;

    UPDATE relances r
       SET status = 'cancelled',
           skip_reason = 'Cycle commercial terminé ou devis ayant reçu une réponse',
           updated_at = NOW()
      FROM devis d
      JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
     WHERE r.devis_id = d.id
       AND r.status IN ('scheduled', 'pending_approval', 'sending')
       AND (
           d.devis_status IN ('signé', 'refusé', 'payé')
           OR ql.lead_status IN ('a_repondu', 'acquis', 'perdu')
       );

    UPDATE relances
       SET status = 'pending_approval', updated_at = NOW()
     WHERE status = 'scheduled'
       AND scheduled_at <= NOW();

    RETURN QUERY
    SELECT r.id, ql.id, d.id
      FROM relances r
      JOIN devis d ON d.id = r.devis_id
      JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
     WHERE r.status IN ('pending_approval', 'sending', 'sent', 'skipped')
       AND ql.lead_status = 'devis_envoyé';
END;
$$;

CREATE OR REPLACE FUNCTION follow_up_claim(p_follow_up_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE v_claimed UUID;
BEGIN
    UPDATE relances
       SET status = 'sending', validated_by = p_user_id,
           validated_at = NOW(), attempt_count = attempt_count + 1,
           last_error = NULL, updated_at = NOW()
     WHERE id = p_follow_up_id AND status = 'pending_approval'
    RETURNING id INTO v_claimed;
    RETURN v_claimed IS NOT NULL;
END;
$$;

CREATE OR REPLACE FUNCTION follow_up_mark_sent(
    p_follow_up_id UUID,
    p_user_id UUID,
    p_subject TEXT,
    p_body TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_task relances%ROWTYPE;
    v_lead_id UUID;
BEGIN
    SELECT * INTO v_task FROM relances WHERE id = p_follow_up_id FOR UPDATE;
    IF NOT FOUND OR v_task.validated_by <> p_user_id THEN
        RAISE EXCEPTION 'Relance non réservable ou déjà traitée' USING ERRCODE = 'P0003';
    END IF;

    -- Rejeu après perte de la réponse RPC : la finalisation a déjà réussi.
    IF v_task.status = 'sent' THEN
        RETURN;
    END IF;
    IF v_task.status <> 'sending' THEN
        RAISE EXCEPTION 'Relance non réservable ou déjà traitée' USING ERRCODE = 'P0003';
    END IF;

    SELECT qualified_lead_id INTO v_lead_id FROM devis WHERE id = v_task.devis_id;
    UPDATE relances SET status = 'sent', sent_at = NOW(), updated_at = NOW()
     WHERE id = p_follow_up_id;

    INSERT INTO interactions (
        qualified_lead_id, commercial_id, devis_id, type, auteur_type,
        canal, contenu, statut_communication
    ) VALUES (
        v_lead_id, p_user_id, v_task.devis_id, 'relance', 'commercial',
        'gmail', 'Objet : ' || p_subject || E'\n\n' || p_body, 'envoyé'
    );
END;
$$;

REVOKE ALL ON FUNCTION follow_up_replace_policy(UUID, BOOLEAN, TIME, TEXT, JSONB, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION follow_up_refresh_queue() FROM PUBLIC;
REVOKE ALL ON FUNCTION follow_up_claim(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION follow_up_mark_sent(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION follow_up_replace_policy(UUID, BOOLEAN, TIME, TEXT, JSONB, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION follow_up_refresh_queue() TO service_role;
GRANT EXECUTE ON FUNCTION follow_up_claim(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION follow_up_mark_sent(UUID, UUID, TEXT, TEXT) TO service_role;
