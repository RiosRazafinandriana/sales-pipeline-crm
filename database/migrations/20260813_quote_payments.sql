-- Paiements manuels des devis. Ce module ne crée aucun nouveau statut Kanban :
-- le suivi financier reste attaché au devis et accepte plusieurs versements.
ALTER TABLE public.devis
  ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS last_payment_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'devis_payment_status_check'
  ) THEN
    ALTER TABLE public.devis
      ADD CONSTRAINT devis_payment_status_check
      CHECK (payment_status IN ('unpaid', 'partial', 'paid'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'devis_paid_amount_check'
  ) THEN
    ALTER TABLE public.devis
      ADD CONSTRAINT devis_paid_amount_check CHECK (paid_amount >= 0);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.quote_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  devis_id UUID NOT NULL REFERENCES public.devis(id) ON DELETE CASCADE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL,
  method TEXT NOT NULL CHECK (
    method IN ('bank_transfer', 'card', 'cash', 'check', 'other')
  ),
  reference TEXT,
  note TEXT,
  recorded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  request_id UUID NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.quote_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON public.quote_payments;
CREATE POLICY "Service role full access" ON public.quote_payments
  FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_quote_payments_quote_paid_at
  ON public.quote_payments(devis_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_devis_payment_follow_up
  ON public.devis(payment_status, last_payment_at DESC)
  WHERE devis_status IN ('signé', 'payé');

-- Corrige les anciennes affaires marquées `payé` par le passage en Acquis.
-- Sans trace de paiement, elles redeviennent simplement signées et à suivre.
UPDATE public.devis
SET devis_status = 'signé',
    payment_status = 'unpaid',
    paid_amount = 0
WHERE devis_status = 'payé'
  AND NOT EXISTS (
    SELECT 1 FROM public.quote_payments qp WHERE qp.devis_id = devis.id
  );

CREATE OR REPLACE FUNCTION public.record_quote_payment(
  p_quote_id UUID,
  p_amount NUMERIC,
  p_paid_at TIMESTAMPTZ,
  p_method TEXT,
  p_reference TEXT,
  p_note TEXT,
  p_recorded_by UUID,
  p_request_id UUID
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quote public.devis%ROWTYPE;
  v_existing public.quote_payments%ROWTYPE;
  v_payment public.quote_payments%ROWTYPE;
  v_paid_amount NUMERIC(14, 2);
  v_payment_status TEXT;
BEGIN
  SELECT * INTO v_existing
  FROM public.quote_payments
  WHERE request_id = p_request_id;

  IF FOUND THEN
    IF v_existing.devis_id <> p_quote_id THEN
      RAISE EXCEPTION USING ERRCODE = 'P0005', MESSAGE = 'Cette requête de paiement a déjà été utilisée.';
    END IF;
    SELECT * INTO v_quote FROM public.devis WHERE id = p_quote_id;
    RETURN jsonb_build_object(
      'paymentId', v_existing.id,
      'paidAmount', v_quote.paid_amount,
      'paymentStatus', v_quote.payment_status
    );
  END IF;

  SELECT * INTO v_quote
  FROM public.devis
  WHERE id = p_quote_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Le devis est introuvable.';
  END IF;
  IF v_quote.devis_status NOT IN ('signé', 'payé') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0006', MESSAGE = 'Le devis doit être signé avant d’enregistrer un paiement.';
  END IF;
  IF p_amount <= 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0007', MESSAGE = 'Le montant du paiement doit être positif.';
  END IF;
  IF ROUND(COALESCE(v_quote.paid_amount, 0) + p_amount, 2) > ROUND(COALESCE(v_quote.amount_ttc, 0), 2) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0005', MESSAGE = 'Le montant dépasse le solde restant du devis.';
  END IF;

  INSERT INTO public.quote_payments (
    devis_id, amount, currency, paid_at, method, reference, note,
    recorded_by, request_id
  ) VALUES (
    p_quote_id, ROUND(p_amount, 2), COALESCE(v_quote.devise, 'EUR'), p_paid_at,
    p_method, NULLIF(BTRIM(p_reference), ''), NULLIF(BTRIM(p_note), ''),
    p_recorded_by, p_request_id
  ) RETURNING * INTO v_payment;

  v_paid_amount := ROUND(COALESCE(v_quote.paid_amount, 0) + p_amount, 2);
  v_payment_status := CASE
    WHEN v_paid_amount >= ROUND(COALESCE(v_quote.amount_ttc, 0), 2) THEN 'paid'
    ELSE 'partial'
  END;

  UPDATE public.devis
  SET paid_amount = v_paid_amount,
      payment_status = v_payment_status,
      last_payment_at = p_paid_at,
      devis_status = CASE WHEN v_payment_status = 'paid' THEN 'payé' ELSE devis_status END,
      updated_at = NOW(),
      updated_by = p_recorded_by
  WHERE id = p_quote_id
  RETURNING * INTO v_quote;

  IF v_payment_status = 'paid' THEN
    PERFORM kanban_apply_transition(
      v_quote.qualified_lead_id,
      'acquis',
      '[]'::jsonb,
      p_quote_id,
      'payé',
      p_recorded_by,
      NULL
    );
  END IF;

  INSERT INTO public.interactions (
    qualified_lead_id, commercial_id, devis_id, type, auteur_type, contenu
  ) VALUES (
    v_quote.qualified_lead_id,
    p_recorded_by,
    p_quote_id,
    'paiement',
    'commercial',
    CONCAT(
      'Paiement de ', TO_CHAR(p_amount, 'FM999999999990D00'), ' ', COALESCE(v_quote.devise, 'EUR'),
      CASE WHEN NULLIF(BTRIM(p_reference), '') IS NOT NULL THEN CONCAT(' · Référence ', BTRIM(p_reference)) ELSE '' END
    )
  );

  RETURN jsonb_build_object(
    'paymentId', v_payment.id,
    'paidAmount', v_paid_amount,
    'paymentStatus', v_payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_quote_payment(UUID, NUMERIC, TIMESTAMPTZ, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_quote_payment(UUID, NUMERIC, TIMESTAMPTZ, TEXT, TEXT, TEXT, UUID, UUID) TO service_role;
