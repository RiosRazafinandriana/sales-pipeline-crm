-- Trace atomiquement la première consultation d'un lien public de devis.
-- Les rafraîchissements suivants ne créent pas de doublon dans l'historique.
CREATE OR REPLACE FUNCTION public.record_public_quote_consultation(
  p_quote_id UUID,
  p_viewed_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_lead_id UUID;
  v_quote_number TEXT;
BEGIN
  UPDATE public.devis
  SET public_viewed_at = p_viewed_at
  WHERE id = p_quote_id
    AND public_viewed_at IS NULL
  RETURNING qualified_lead_id, devis_number
  INTO v_lead_id, v_quote_number;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.interactions (
    qualified_lead_id,
    devis_id,
    type,
    auteur_type,
    contenu,
    created_at
  ) VALUES (
    v_lead_id,
    p_quote_id,
    'consultation_devis',
    'système',
    format('Le devis %s a été consulté en ligne par le client.', v_quote_number),
    p_viewed_at
  );

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.record_public_quote_consultation(UUID, TIMESTAMPTZ)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_public_quote_consultation(UUID, TIMESTAMPTZ)
TO service_role;

-- Reprend les consultations déjà horodatées avant l'ajout de l'interaction.
INSERT INTO public.interactions (
  qualified_lead_id,
  devis_id,
  type,
  auteur_type,
  contenu,
  created_at
)
SELECT
  quote.qualified_lead_id,
  quote.id,
  'consultation_devis',
  'système',
  format('Le devis %s a été consulté en ligne par le client.', quote.devis_number),
  quote.public_viewed_at
FROM public.devis AS quote
WHERE quote.public_viewed_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.interactions AS interaction
    WHERE interaction.devis_id = quote.id
      AND interaction.type = 'consultation_devis'
  );
