UPDATE public.projects
SET status = 'active'
WHERE status IS NULL OR status NOT IN ('active', 'archived');

ALTER TABLE public.projects
  ALTER COLUMN status SET DEFAULT 'active',
  ALTER COLUMN status SET NOT NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE;

ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_status_check;

ALTER TABLE public.projects
  ADD CONSTRAINT projects_status_check CHECK (status IN ('active', 'archived'));

CREATE INDEX IF NOT EXISTS idx_projects_account_status
  ON public.projects(account_id, status);
