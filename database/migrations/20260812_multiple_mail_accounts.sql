-- Plusieurs comptes e-mail par utilisateur, avec une affectation explicite
-- pour chaque usage métier. Les anciennes connexions restent opérationnelles.

ALTER TABLE public.mail_accounts
  DROP CONSTRAINT IF EXISTS unique_user_provider;

ALTER TABLE public.mail_accounts
  DROP CONSTRAINT IF EXISTS unique_user_provider_email;

ALTER TABLE public.mail_accounts
  ADD CONSTRAINT unique_user_provider_email
  UNIQUE (user_id, provider, email);

CREATE TABLE IF NOT EXISTS public.mail_account_assignments (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  usage TEXT NOT NULL CHECK (
    usage IN ('general', 'quotes', 'follow_ups', 'calendar')
  ),
  mail_account_id UUID NOT NULL REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, usage)
);

CREATE INDEX IF NOT EXISTS idx_mail_account_assignments_account
  ON public.mail_account_assignments(mail_account_id);

ALTER TABLE public.mail_account_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON public.mail_account_assignments;
CREATE POLICY "Service role full access" ON public.mail_account_assignments
  FOR ALL TO service_role USING (TRUE) WITH CHECK (TRUE);

-- Le compte historique devient le compte de référence pour les trois usages
-- d'envoi. Calendar ne lui est attribué que si le scope a bien été accordé.
INSERT INTO public.mail_account_assignments (user_id, usage, mail_account_id)
SELECT user_id, usage, id
FROM public.mail_accounts
CROSS JOIN (VALUES ('general'), ('quotes'), ('follow_ups')) AS usages(usage)
WHERE provider = 'GMAIL'
ON CONFLICT (user_id, usage) DO NOTHING;

INSERT INTO public.mail_account_assignments (user_id, usage, mail_account_id)
SELECT user_id, 'calendar', id
FROM public.mail_accounts
WHERE provider = 'GMAIL'
  AND granted_scopes @> ARRAY['https://www.googleapis.com/auth/calendar.events']::TEXT[]
ON CONFLICT (user_id, usage) DO NOTHING;
