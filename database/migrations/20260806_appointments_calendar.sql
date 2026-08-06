-- Agenda Monetiq Flow : source de vérité interne et synchronisation externe optionnelle.
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  qualified_lead_id UUID NOT NULL REFERENCES public.qualified_leads(id) ON DELETE CASCADE,
  commercial_id UUID REFERENCES public.commercial_accounts(id) ON DELETE SET NULL,
  appointment_type TEXT NOT NULL CHECK (appointment_type IN ('rdv_decouverte', 'rdv', 'rdv_closing')),
  title TEXT NOT NULL,
  description TEXT,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  location TEXT,
  meeting_url TEXT,
  status TEXT NOT NULL DEFAULT 'planned'
    CHECK (status IN ('planned', 'confirmed', 'completed', 'cancelled', 'no_show')),
  external_provider TEXT CHECK (external_provider IN ('google')),
  external_calendar_id TEXT,
  external_event_id TEXT,
  external_html_link TEXT,
  sync_status TEXT NOT NULL DEFAULT 'not_synced'
    CHECK (sync_status IN ('not_synced', 'pending', 'synced', 'error')),
  sync_error TEXT,
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT appointments_time_range_check CHECK (end_at > start_at)
);

ALTER TABLE public.interactions
  ADD COLUMN IF NOT EXISTS appointment_id UUID
    REFERENCES public.appointments(id) ON DELETE SET NULL;

ALTER TABLE public.mail_accounts
  ADD COLUMN IF NOT EXISTS granted_scopes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON public.appointments;
CREATE POLICY "Service role full access" ON public.appointments
  FOR ALL TO service_role USING (TRUE) WITH CHECK (TRUE);

CREATE INDEX IF NOT EXISTS idx_appointments_project_start
  ON public.appointments(project_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appointments_lead_start
  ON public.appointments(qualified_lead_id, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_commercial_start
  ON public.appointments(commercial_id, start_at)
  WHERE status IN ('planned', 'confirmed');
CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_external_event
  ON public.appointments(external_provider, external_calendar_id, external_event_id)
  WHERE external_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interactions_appointment
  ON public.interactions(appointment_id)
  WHERE appointment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.appointment_create(
  p_project_id UUID,
  p_lead_id UUID,
  p_commercial_id UUID,
  p_appointment_type TEXT,
  p_title TEXT,
  p_description TEXT,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ,
  p_timezone TEXT,
  p_location TEXT,
  p_meeting_url TEXT,
  p_sync_requested BOOLEAN DEFAULT FALSE
)
RETURNS public.appointments
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE v_appointment public.appointments;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.qualified_leads
    WHERE id = p_lead_id AND project_id = p_project_id
  ) THEN
    RAISE EXCEPTION 'Lead introuvable dans ce projet' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.appointments (
    project_id, qualified_lead_id, commercial_id, appointment_type, title,
    description, start_at, end_at, timezone, location, meeting_url, sync_status
  ) VALUES (
    p_project_id, p_lead_id, p_commercial_id, p_appointment_type, p_title,
    p_description, p_start_at, p_end_at, p_timezone, p_location, p_meeting_url,
    CASE WHEN p_sync_requested THEN 'pending' ELSE 'not_synced' END
  ) RETURNING * INTO v_appointment;

  INSERT INTO public.interactions (
    qualified_lead_id, commercial_id, appointment_id, type, auteur_type,
    contenu, date_planifiee, statut_communication
  ) VALUES (
    p_lead_id, p_commercial_id, v_appointment.id, p_appointment_type,
    'commercial', p_description, p_start_at, 'planifié'
  );

  RETURN v_appointment;
END;
$$;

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
DECLARE v_appointment public.appointments;
BEGIN
  UPDATE public.appointments
  SET appointment_type = p_appointment_type,
      title = p_title,
      description = p_description,
      start_at = p_start_at,
      end_at = p_end_at,
      timezone = p_timezone,
      location = p_location,
      meeting_url = p_meeting_url,
      sync_status = CASE WHEN external_event_id IS NULL THEN sync_status ELSE 'pending' END,
      sync_error = NULL,
      version = version + 1,
      updated_at = NOW()
  WHERE id = p_appointment_id
    AND version = p_expected_version
    AND status <> 'cancelled'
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
    v_appointment.start_at, 'replanifié'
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
DECLARE v_appointment public.appointments;
DECLARE v_label TEXT;
BEGIN
  UPDATE public.appointments
  SET status = p_status,
      sync_status = CASE WHEN external_event_id IS NULL THEN sync_status ELSE 'pending' END,
      sync_error = NULL,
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
    ELSE 'planifié'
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

REVOKE ALL ON FUNCTION public.appointment_create(UUID, UUID, UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.appointment_update(UUID, UUID, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.appointment_set_status(UUID, UUID, BIGINT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.appointment_create(UUID, UUID, UUID, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.appointment_update(UUID, UUID, BIGINT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.appointment_set_status(UUID, UUID, BIGINT, TEXT, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.kanban_broadcast_appointment_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, realtime
AS $$
DECLARE v_appointment public.appointments%ROWTYPE;
DECLARE v_lead public.qualified_leads%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_appointment := OLD;
  ELSE
    v_appointment := NEW;
  END IF;
  SELECT * INTO v_lead
  FROM public.qualified_leads
  WHERE id = v_appointment.qualified_lead_id;

  IF FOUND THEN
    PERFORM realtime.send(
      jsonb_build_object(
        'entity', 'appointment',
        'operation', lower(TG_OP),
        'projectId', v_lead.project_id,
        'leadId', v_lead.id,
        'previousStatus', v_lead.lead_status,
        'nextStatus', v_lead.lead_status,
        'version', v_lead.version,
        'occurredAt', NOW()
      ),
      'kanban.changed', 'kanban-events', TRUE
    );
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS appointments_kanban_broadcast ON public.appointments;
CREATE TRIGGER appointments_kanban_broadcast
AFTER INSERT OR UPDATE OR DELETE ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.kanban_broadcast_appointment_change();
