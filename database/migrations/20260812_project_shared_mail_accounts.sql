CREATE TABLE IF NOT EXISTS public.project_mail_account_assignments (
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  usage TEXT NOT NULL CHECK (
    usage IN ('general', 'quotes', 'follow_ups', 'calendar')
  ),
  mail_account_id UUID NOT NULL REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
  configured_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (project_id, usage)
);

CREATE INDEX IF NOT EXISTS idx_project_mail_accounts_account
  ON public.project_mail_account_assignments(mail_account_id);

ALTER TABLE public.project_mail_account_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON public.project_mail_account_assignments;
CREATE POLICY "Service role full access" ON public.project_mail_account_assignments
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);
