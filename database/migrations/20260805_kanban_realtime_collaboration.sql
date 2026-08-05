ALTER TABLE public.qualified_leads
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS treatment_commercial_id UUID
    REFERENCES public.commercial_accounts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS treatment_started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS treatment_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_qualified_leads_treatment_expiry
  ON public.qualified_leads(treatment_expires_at)
  WHERE treatment_commercial_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.qualified_leads_touch_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();
  IF NEW.version = OLD.version THEN
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS qualified_leads_touch_version_trigger
  ON public.qualified_leads;
CREATE TRIGGER qualified_leads_touch_version_trigger
BEFORE UPDATE ON public.qualified_leads
FOR EACH ROW EXECUTE FUNCTION public.qualified_leads_touch_version();

CREATE OR REPLACE FUNCTION public.kanban_acquire_lead_treatment(
  p_lead_id UUID,
  p_commercial_id UUID,
  p_ttl_seconds INTEGER DEFAULT 120
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acquired BOOLEAN;
BEGIN
  UPDATE public.qualified_leads
  SET treatment_commercial_id = p_commercial_id,
      treatment_started_at = CASE
        WHEN treatment_commercial_id = p_commercial_id
          THEN COALESCE(treatment_started_at, NOW())
        ELSE NOW()
      END,
      treatment_expires_at = NOW() + make_interval(secs => p_ttl_seconds)
  WHERE id = p_lead_id
    AND (
      treatment_commercial_id IS NULL
      OR treatment_expires_at IS NULL
      OR treatment_expires_at <= NOW()
      OR treatment_commercial_id = p_commercial_id
    )
  RETURNING TRUE INTO v_acquired;

  RETURN COALESCE(v_acquired, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION public.kanban_heartbeat_lead_treatment(
  p_lead_id UUID,
  p_commercial_id UUID,
  p_ttl_seconds INTEGER DEFAULT 120
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_renewed BOOLEAN;
BEGIN
  UPDATE public.qualified_leads
  SET treatment_expires_at = NOW() + make_interval(secs => p_ttl_seconds)
  WHERE id = p_lead_id
    AND treatment_commercial_id = p_commercial_id
    AND treatment_expires_at > NOW()
  RETURNING TRUE INTO v_renewed;

  RETURN COALESCE(v_renewed, FALSE);
END;
$$;

CREATE OR REPLACE FUNCTION public.kanban_release_lead_treatment(
  p_lead_id UUID,
  p_commercial_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_released BOOLEAN;
BEGIN
  UPDATE public.qualified_leads
  SET treatment_commercial_id = NULL,
      treatment_started_at = NULL,
      treatment_expires_at = NULL
  WHERE id = p_lead_id
    AND treatment_commercial_id = p_commercial_id
  RETURNING TRUE INTO v_released;

  RETURN COALESCE(v_released, FALSE);
END;
$$;

REVOKE ALL ON FUNCTION public.kanban_acquire_lead_treatment(UUID, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kanban_heartbeat_lead_treatment(UUID, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kanban_release_lead_treatment(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.kanban_acquire_lead_treatment(UUID, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.kanban_heartbeat_lead_treatment(UUID, UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.kanban_release_lead_treatment(UUID, UUID) TO service_role;

DROP FUNCTION IF EXISTS public.kanban_apply_transition(UUID, TEXT, JSONB, UUID, TEXT);
CREATE OR REPLACE FUNCTION public.kanban_apply_transition(
  p_lead_id UUID,
  p_lead_status TEXT,
  p_interactions JSONB,
  p_quote_id UUID DEFAULT NULL,
  p_quote_status TEXT DEFAULT NULL,
  p_commercial_id UUID DEFAULT NULL,
  p_expected_version BIGINT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_lead public.qualified_leads%ROWTYPE;
BEGIN
  SELECT * INTO v_lead
  FROM public.qualified_leads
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

  UPDATE public.qualified_leads
  SET lead_status = p_lead_status
  WHERE id = p_lead_id;

  IF jsonb_array_length(p_interactions) > 0 THEN
    INSERT INTO public.interactions (
      qualified_lead_id, commercial_id, devis_id, type, auteur_type,
      canal, contenu, date_planifiee, duree_appel, statut_communication
    )
    SELECT
      p_lead_id, i.commercial_id, i.devis_id, i.type, i.auteur_type,
      i.canal, i.contenu, i.date_planifiee, i.duree_appel,
      i.statut_communication
    FROM jsonb_to_recordset(p_interactions) AS i(
      commercial_id UUID,
      devis_id UUID,
      type TEXT,
      auteur_type TEXT,
      canal TEXT,
      contenu TEXT,
      date_planifiee TIMESTAMPTZ,
      duree_appel INT,
      statut_communication TEXT
    );
  END IF;

  IF p_quote_id IS NOT NULL AND p_quote_status IS NOT NULL THEN
    UPDATE public.devis
    SET devis_status = p_quote_status
    WHERE id = p_quote_id
      AND qualified_lead_id = p_lead_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Devis introuvable pour ce lead' USING ERRCODE = 'P0002';
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.kanban_broadcast_lead_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, realtime
AS $$
DECLARE
  v_project_id UUID;
  v_lead_id UUID;
  v_version BIGINT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_project_id := OLD.project_id;
    v_lead_id := OLD.id;
    v_version := OLD.version;
  ELSE
    v_project_id := NEW.project_id;
    v_lead_id := NEW.id;
    v_version := NEW.version;
  END IF;

  PERFORM realtime.send(
    jsonb_build_object(
      'entity', 'lead',
      'operation', lower(TG_OP),
      'projectId', v_project_id,
      'leadId', v_lead_id,
      'previousStatus', CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.lead_status END,
      'nextStatus', CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE NEW.lead_status END,
      'version', v_version,
      'occurredAt', NOW()
    ),
    'kanban.changed',
    'kanban-events',
    TRUE
  );
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.kanban_broadcast_related_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, realtime
AS $$
DECLARE
  v_lead_id UUID;
  v_entity TEXT;
  v_lead public.qualified_leads%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_lead_id := OLD.qualified_lead_id;
  ELSE
    v_lead_id := NEW.qualified_lead_id;
  END IF;

  IF TG_TABLE_NAME = 'interactions' THEN
    v_entity := 'interaction';
  ELSE
    v_entity := 'quote';
  END IF;

  SELECT * INTO v_lead
  FROM public.qualified_leads
  WHERE id = v_lead_id;

  IF FOUND THEN
    PERFORM realtime.send(
      jsonb_build_object(
        'entity', v_entity,
        'operation', lower(TG_OP),
        'projectId', v_lead.project_id,
        'leadId', v_lead.id,
        'previousStatus', v_lead.lead_status,
        'nextStatus', v_lead.lead_status,
        'version', v_lead.version,
        'occurredAt', NOW()
      ),
      'kanban.changed',
      'kanban-events',
      TRUE
    );
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS qualified_leads_kanban_broadcast ON public.qualified_leads;
CREATE TRIGGER qualified_leads_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON public.qualified_leads
FOR EACH ROW EXECUTE FUNCTION public.kanban_broadcast_lead_change();

DROP TRIGGER IF EXISTS interactions_kanban_broadcast ON public.interactions;
CREATE TRIGGER interactions_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON public.interactions
FOR EACH ROW EXECUTE FUNCTION public.kanban_broadcast_related_change();

DROP TRIGGER IF EXISTS devis_kanban_broadcast ON public.devis;
CREATE TRIGGER devis_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON public.devis
FOR EACH ROW EXECUTE FUNCTION public.kanban_broadcast_related_change();
