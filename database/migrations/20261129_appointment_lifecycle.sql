-- Cycle de vie strict des rendez-vous et historique d'édition explicite.
CREATE OR REPLACE FUNCTION public.appointment_update(
  p_appointment_id UUID,
  p_commercial_id UUID,
  p_expected_version BIGINT,
  p_appointment_type TEXT,
  p_title TEXT,
  p_description TEXT,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ,
  p_timezone TEXT,
  p_location TEXT,
  p_meeting_url TEXT
)
RETURNS public.appointments
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE v_current public.appointments;
DECLARE v_appointment public.appointments;
DECLARE v_label TEXT;
BEGIN
  SELECT * INTO v_current
  FROM public.appointments
  WHERE id = p_appointment_id AND version = p_expected_version
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rendez-vous introuvable ou version obsolète' USING ERRCODE = 'P0003';
  END IF;

  IF v_current.status NOT IN ('planned', 'confirmed') THEN
    RAISE EXCEPTION 'Un rendez-vous clôturé ne peut plus être modifié' USING ERRCODE = 'P0003';
  END IF;

  IF v_current.appointment_type IS NOT DISTINCT FROM p_appointment_type
    AND v_current.title IS NOT DISTINCT FROM p_title
    AND v_current.description IS NOT DISTINCT FROM p_description
    AND v_current.start_at IS NOT DISTINCT FROM p_start_at
    AND v_current.end_at IS NOT DISTINCT FROM p_end_at
    AND v_current.timezone IS NOT DISTINCT FROM p_timezone
    AND v_current.location IS NOT DISTINCT FROM p_location
    AND v_current.meeting_url IS NOT DISTINCT FROM p_meeting_url
  THEN
    RETURN v_current;
  END IF;

  v_label := CASE
    WHEN v_current.appointment_type IS DISTINCT FROM p_appointment_type
      OR v_current.start_at IS DISTINCT FROM p_start_at
      OR v_current.end_at IS DISTINCT FROM p_end_at
      OR v_current.timezone IS DISTINCT FROM p_timezone
    THEN 'replanifié'
    ELSE 'modifié'
  END;

  UPDATE public.appointments
  SET appointment_type = p_appointment_type,
      title = p_title,
      description = p_description,
      start_at = p_start_at,
      end_at = p_end_at,
      timezone = p_timezone,
      location = p_location,
      meeting_url = p_meeting_url,
      sync_status = CASE
        WHEN external_event_id IS NULL THEN sync_status
        ELSE 'pending'
      END,
      sync_error = NULL,
      version = version + 1,
      updated_at = NOW()
  WHERE id = p_appointment_id AND version = p_expected_version
  RETURNING * INTO v_appointment;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rendez-vous introuvable ou version obsolète' USING ERRCODE = 'P0003';
  END IF;

  INSERT INTO public.interactions (
    qualified_lead_id, commercial_id, appointment_id, type, auteur_type,
    contenu, date_planifiee, statut_communication
  ) VALUES (
    v_appointment.qualified_lead_id, p_commercial_id, v_appointment.id,
    v_appointment.appointment_type, 'commercial', v_appointment.description,
    v_appointment.start_at, v_label
  );

  RETURN v_appointment;
END;
$$;

CREATE OR REPLACE FUNCTION public.appointment_set_status(
  p_appointment_id UUID,
  p_commercial_id UUID,
  p_expected_version BIGINT,
  p_status TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE v_current public.appointments;
DECLARE v_appointment public.appointments;
DECLARE v_label TEXT;
BEGIN
  SELECT * INTO v_current
  FROM public.appointments
  WHERE id = p_appointment_id AND version = p_expected_version
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rendez-vous introuvable ou version obsolète' USING ERRCODE = 'P0003';
  END IF;

  IF NOT (
    (v_current.status = 'planned' AND p_status IN ('confirmed', 'completed', 'no_show', 'cancelled'))
    OR
    (v_current.status = 'confirmed' AND p_status IN ('completed', 'no_show', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'Transition de rendez-vous non autorisée' USING ERRCODE = 'P0003';
  END IF;

  UPDATE public.appointments
  SET status = p_status,
      sync_status = CASE
        WHEN p_status = 'cancelled' AND external_event_id IS NOT NULL THEN 'pending'
        ELSE sync_status
      END,
      sync_error = CASE
        WHEN p_status = 'cancelled' THEN NULL
        ELSE sync_error
      END,
      version = version + 1,
      updated_at = NOW()
  WHERE id = p_appointment_id AND version = p_expected_version
  RETURNING * INTO v_appointment;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rendez-vous introuvable ou version obsolète' USING ERRCODE = 'P0003';
  END IF;

  v_label := CASE p_status
    WHEN 'cancelled' THEN 'annulé'
    WHEN 'completed' THEN 'effectué'
    WHEN 'no_show' THEN 'absent'
    WHEN 'confirmed' THEN 'confirmé'
  END;

  INSERT INTO public.interactions (
    qualified_lead_id, commercial_id, appointment_id, type, auteur_type,
    contenu, date_planifiee, statut_communication
  ) VALUES (
    v_appointment.qualified_lead_id, p_commercial_id, v_appointment.id,
    v_appointment.appointment_type, 'commercial', p_note,
    v_appointment.start_at, v_label
  );

  RETURN v_appointment;
END;
$$;

REVOKE ALL ON FUNCTION public.appointment_update(UUID, UUID, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.appointment_set_status(UUID, UUID, BIGINT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.appointment_update(UUID, UUID, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.appointment_set_status(UUID, UUID, BIGINT, TEXT, TEXT) TO service_role;
