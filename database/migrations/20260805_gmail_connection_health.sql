ALTER TABLE public.mail_accounts
  ADD COLUMN IF NOT EXISTS connection_status TEXT NOT NULL DEFAULT 'connected',
  ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS last_error TEXT;

ALTER TABLE public.mail_accounts
  DROP CONSTRAINT IF EXISTS mail_accounts_connection_status_check;

ALTER TABLE public.mail_accounts
  ADD CONSTRAINT mail_accounts_connection_status_check
  CHECK (connection_status IN ('connected', 'reconnect_required'));

UPDATE public.mail_accounts
SET connection_status = 'connected'
WHERE connection_status IS NULL;
