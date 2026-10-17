-- Acceptation simple d'un devis public et arbitrage atomique avec le refus.

CREATE TABLE IF NOT EXISTS public.quote_acceptance_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  devis_id UUID NOT NULL UNIQUE REFERENCES public.devis(id) ON DELETE CASCADE,
  accepted_at TIMESTAMPTZ NOT NULL,
  ip INET NULL,
  user_agent TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quote_acceptance_events_accepted_at
  ON public.quote_acceptance_events USING BTREE (accepted_at);

CREATE OR REPLACE FUNCTION public.record_public_quote_decision(
  p_quote_id UUID,
  p_decision TEXT,
  p_decided_at TIMESTAMPTZ,
  p_rejection_reason TEXT DEFAULT NULL,
  p_ip INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_quote devis%ROWTYPE;
  v_outcome TEXT;
  v_effective_at TIMESTAMPTZ;
BEGIN
  IF p_decision NOT IN ('accept', 'reject') THEN
    RAISE EXCEPTION 'Décision publique invalide : %', p_decision
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_quote
  FROM devis
  WHERE id = p_quote_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Devis introuvable.' USING ERRCODE = 'P0002';
  END IF;

  IF p_decision = 'accept' THEN
    IF v_quote.devis_status = 'refusé' OR v_quote.public_rejected_at IS NOT NULL THEN
      RETURN jsonb_build_object(
        'outcome', 'rejected',
        'decidedAt', COALESCE(v_quote.public_rejected_at, v_quote.rejected_at)
      );
    END IF;

    IF v_quote.public_accepted_at IS NOT NULL THEN
      RETURN jsonb_build_object(
        'outcome', 'already_accepted',
        'decidedAt', v_quote.public_accepted_at
      );
    END IF;

    v_effective_at := p_decided_at;
    UPDATE devis
    SET devis_status = CASE WHEN devis_status = 'payé' THEN devis_status ELSE 'signé' END,
        signed_at = COALESCE(signed_at, v_effective_at),
        public_accepted_at = v_effective_at,
        public_rejected_at = NULL,
        public_rejection_reason = NULL,
        rejected_at = NULL,
        rejection_reason = NULL
    WHERE id = p_quote_id;

    INSERT INTO quote_acceptance_events (
      devis_id, accepted_at, ip, user_agent, created_at
    ) VALUES (
      p_quote_id, v_effective_at, p_ip, LEFT(p_user_agent, 512), v_effective_at
    )
    ON CONFLICT (devis_id) DO NOTHING;

    v_outcome := 'accepted';
  ELSE
    IF v_quote.devis_status IN ('signé', 'payé')
       OR v_quote.public_accepted_at IS NOT NULL THEN
      RETURN jsonb_build_object(
        'outcome', 'accepted',
        'decidedAt', COALESCE(v_quote.public_accepted_at, v_quote.signed_at)
      );
    END IF;

    IF v_quote.public_rejected_at IS NOT NULL THEN
      RETURN jsonb_build_object(
        'outcome', 'already_rejected',
        'decidedAt', v_quote.public_rejected_at
      );
    END IF;

    v_effective_at := p_decided_at;
    UPDATE devis
    SET devis_status = 'refusé',
        rejected_at = v_effective_at,
        rejection_reason = NULLIF(BTRIM(p_rejection_reason), ''),
        public_rejected_at = v_effective_at,
        public_rejection_reason = NULLIF(BTRIM(p_rejection_reason), ''),
        public_accepted_at = NULL
    WHERE id = p_quote_id;

    v_outcome := 'rejected';
  END IF;

  RETURN jsonb_build_object('outcome', v_outcome, 'decidedAt', v_effective_at);
END;
$$;

REVOKE ALL ON FUNCTION public.record_public_quote_decision(
  UUID, TEXT, TIMESTAMPTZ, TEXT, INET, TEXT
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_public_quote_decision(
  UUID, TEXT, TIMESTAMPTZ, TEXT, INET, TEXT
) TO service_role;
