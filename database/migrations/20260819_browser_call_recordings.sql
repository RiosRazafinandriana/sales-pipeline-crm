ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS calling_mode TEXT NOT NULL DEFAULT 'fake_softphone'
  CHECK (calling_mode IN ('fake_softphone', 'browser_recording'));

CREATE TABLE IF NOT EXISTS call_recordings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  qualified_lead_id UUID NOT NULL REFERENCES qualified_leads(id) ON DELETE CASCADE,
  commercial_id UUID NOT NULL REFERENCES commercial_accounts(id) ON DELETE CASCADE,
  interaction_id UUID NULL REFERENCES interactions(id) ON DELETE SET NULL,
  storage_path TEXT NULL UNIQUE,
  mime_type TEXT NULL,
  size_bytes BIGINT NULL CHECK (size_bytes IS NULL OR size_bytes >= 0),
  duration_seconds INT NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'uploaded', 'failed')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS call_recordings_lead_idx
  ON call_recordings (qualified_lead_id, created_at DESC);
CREATE INDEX IF NOT EXISTS call_recordings_expiry_idx
  ON call_recordings (expires_at)
  WHERE status = 'uploaded';

ALTER TABLE call_recordings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access" ON call_recordings;
CREATE POLICY "Service role full access" ON call_recordings
  FOR ALL TO service_role USING (true) WITH CHECK (true);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'call-recordings',
  'call-recordings',
  false,
  104857600,
  ARRAY['audio/webm', 'audio/ogg', 'audio/mp4']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Service role full access call recordings" ON storage.objects;
CREATE POLICY "Service role full access call recordings" ON storage.objects
  FOR ALL TO service_role
  USING (bucket_id = 'call-recordings')
  WITH CHECK (bucket_id = 'call-recordings');

