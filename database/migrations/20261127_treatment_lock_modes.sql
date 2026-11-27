ALTER TABLE public.qualified_leads
  ADD COLUMN IF NOT EXISTS treatment_mode TEXT
    CHECK (treatment_mode IN ('manual', 'action')),
  ADD COLUMN IF NOT EXISTS treatment_action TEXT;

UPDATE public.qualified_leads
SET treatment_mode = 'manual',
    treatment_action = NULL
WHERE treatment_commercial_id IS NOT NULL
  AND treatment_expires_at > NOW()
  AND treatment_mode IS NULL;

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
      treatment_expires_at = NOW() + make_interval(secs => p_ttl_seconds),
      treatment_mode = 'manual',
      treatment_action = NULL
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

CREATE OR REPLACE FUNCTION public.kanban_acquire_lead_treatment_v2(
  p_lead_id UUID,
  p_commercial_id UUID,
  p_mode TEXT,
  p_action_id TEXT DEFAULT NULL,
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
  IF p_mode NOT IN ('manual', 'action') THEN
    RAISE EXCEPTION 'Mode de traitement invalide';
  END IF;

  UPDATE public.qualified_leads
  SET treatment_commercial_id = p_commercial_id,
      treatment_started_at = CASE
        WHEN treatment_commercial_id = p_commercial_id
             AND treatment_expires_at > NOW()
          THEN COALESCE(treatment_started_at, NOW())
        ELSE NOW()
      END,
      treatment_expires_at = NOW() + make_interval(secs => p_ttl_seconds),
      treatment_mode = CASE
        WHEN treatment_commercial_id = p_commercial_id
             AND treatment_expires_at > NOW()
             AND treatment_mode = 'manual'
          THEN 'manual'
        ELSE p_mode
      END,
      treatment_action = CASE
        WHEN treatment_commercial_id = p_commercial_id
             AND treatment_expires_at > NOW()
             AND treatment_mode = 'manual'
          THEN NULL
        WHEN p_mode = 'action' THEN NULLIF(BTRIM(p_action_id), '')
        ELSE NULL
      END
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

CREATE OR REPLACE FUNCTION public.kanban_release_lead_treatment_v2(
  p_lead_id UUID,
  p_commercial_id UUID,
  p_expected_mode TEXT DEFAULT NULL,
  p_expected_action_id TEXT DEFAULT NULL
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
      treatment_expires_at = NULL,
      treatment_mode = NULL,
      treatment_action = NULL
  WHERE id = p_lead_id
    AND treatment_commercial_id = p_commercial_id
    AND (p_expected_mode IS NULL OR treatment_mode = p_expected_mode)
    AND (p_expected_action_id IS NULL OR treatment_action = p_expected_action_id)
  RETURNING TRUE INTO v_released;

  RETURN COALESCE(v_released, FALSE);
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
      treatment_expires_at = NULL,
      treatment_mode = NULL,
      treatment_action = NULL
  WHERE id = p_lead_id
    AND treatment_commercial_id = p_commercial_id
  RETURNING TRUE INTO v_released;

  RETURN COALESCE(v_released, FALSE);
END;
$$;

REVOKE ALL ON FUNCTION public.kanban_acquire_lead_treatment_v2(UUID, UUID, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.kanban_release_lead_treatment_v2(UUID, UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.kanban_acquire_lead_treatment_v2(UUID, UUID, TEXT, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.kanban_release_lead_treatment_v2(UUID, UUID, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.qualified_leads_release_terminal_treatment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.lead_status = 'perdu' AND OLD.lead_status IS DISTINCT FROM NEW.lead_status THEN
    NEW.treatment_commercial_id := NULL;
    NEW.treatment_started_at := NULL;
    NEW.treatment_expires_at := NULL;
    NEW.treatment_mode := NULL;
    NEW.treatment_action := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS qualified_leads_release_terminal_treatment_trigger
  ON public.qualified_leads;
CREATE TRIGGER qualified_leads_release_terminal_treatment_trigger
BEFORE UPDATE OF lead_status ON public.qualified_leads
FOR EACH ROW EXECUTE FUNCTION public.qualified_leads_release_terminal_treatment();
