-- Retrait du tunnel de signature électronique des devis.
-- Les colonnes d'acceptation portées par `devis` sont conservées pour le futur
-- parcours d'acceptation simple.

DROP TABLE IF EXISTS public.quote_signature_events;
DROP TABLE IF EXISTS public.quote_signatures;

DROP FUNCTION IF EXISTS public.increment_quote_signature_otp_attempts(UUID);
DROP FUNCTION IF EXISTS public.quote_signature_events_append_only();
DROP FUNCTION IF EXISTS public.quote_signatures_freeze_evidence();

ALTER TABLE public.quote_templates
    DROP COLUMN IF EXISTS signature_strong_threshold_amount;

DELETE FROM storage.objects
WHERE bucket_id = 'quote-signature-assets';

DELETE FROM storage.buckets
WHERE id = 'quote-signature-assets';
