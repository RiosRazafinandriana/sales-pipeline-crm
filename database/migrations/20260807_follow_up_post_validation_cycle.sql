-- Sépare le cycle de relance du statut documentaire du devis.
-- À exécuter après 20260807_configurable_follow_ups.sql.
BEGIN;

UPDATE public.devis
SET devis_status = 'envoyé',
    updated_at = NOW()
WHERE devis_status = 'a_relancer';

CREATE OR REPLACE FUNCTION public.follow_up_refresh_queue()
RETURNS TABLE (follow_up_id UUID, lead_id UUID, quote_id UUID)
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    INSERT INTO relances (
        project_id, devis_id, policy_id, policy_step_id, step_label,
        delay_days, scheduled_at, status
    )
    SELECT ql.project_id, d.id, p.id, s.id, s.label, s.delay_days,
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
      AND (d.devis_status IN ('signé', 'refusé', 'payé')
           OR ql.lead_status IN ('a_repondu', 'acquis', 'perdu'));

    UPDATE relances
    SET status = 'pending_approval', updated_at = NOW()
    WHERE status = 'scheduled' AND scheduled_at <= NOW();

    RETURN QUERY
    SELECT r.id, ql.id, d.id
    FROM relances r
    JOIN devis d ON d.id = r.devis_id
    JOIN qualified_leads ql ON ql.id = d.qualified_lead_id
    WHERE r.status IN ('pending_approval', 'sending', 'sent', 'skipped')
      AND ql.lead_status = 'devis_envoyé';
END;
$$;

CREATE OR REPLACE FUNCTION public.follow_up_cancel_on_quote_resolution()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF NEW.devis_status IN ('signé', 'refusé', 'payé')
       AND NEW.devis_status IS DISTINCT FROM OLD.devis_status THEN
        UPDATE relances
        SET status = 'cancelled',
            skip_reason = 'Devis ayant reçu une réponse ou cycle commercial terminé',
            updated_at = NOW()
        WHERE devis_id = NEW.id
          AND status IN ('scheduled', 'pending_approval', 'sending');
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_follow_up_cancel_on_quote_resolution ON public.devis;
CREATE TRIGGER trg_follow_up_cancel_on_quote_resolution
AFTER UPDATE OF devis_status ON public.devis
FOR EACH ROW EXECUTE FUNCTION public.follow_up_cancel_on_quote_resolution();

CREATE OR REPLACE FUNCTION public.follow_up_cancel_on_lead_resolution()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF NEW.lead_status IN ('a_repondu', 'acquis', 'perdu')
       AND NEW.lead_status IS DISTINCT FROM OLD.lead_status THEN
        UPDATE relances r
        SET status = 'cancelled',
            skip_reason = 'Réponse reçue ou cycle commercial terminé',
            updated_at = NOW()
        FROM devis d
        WHERE d.id = r.devis_id
          AND d.qualified_lead_id = NEW.id
          AND r.status IN ('scheduled', 'pending_approval', 'sending');
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_follow_up_cancel_on_lead_resolution ON public.qualified_leads;
CREATE TRIGGER trg_follow_up_cancel_on_lead_resolution
AFTER UPDATE OF lead_status ON public.qualified_leads
FOR EACH ROW EXECUTE FUNCTION public.follow_up_cancel_on_lead_resolution();

REVOKE ALL ON FUNCTION public.follow_up_refresh_queue() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.follow_up_refresh_queue() TO service_role;

COMMIT;
