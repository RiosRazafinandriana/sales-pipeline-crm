-- Schéma proposé pour la table `automation_logs`
-- Gardez l'upsert sur `imt_id` tel qu'utilisé par le backend.

CREATE TABLE IF NOT EXISTS automation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  imt_id VARCHAR(255) UNIQUE NOT NULL,
  execution_id VARCHAR(255) NOT NULL,
  scenario_id VARCHAR(255),
  scenario_name VARCHAR(255),
  event_type VARCHAR(255),
  status_code INTEGER,
  timestamp_utc TIMESTAMPTZ NOT NULL,
  duration_ms INTEGER DEFAULT 0,
  operations_consumed INTEGER DEFAULT 0,
  transfer_bytes BIGINT DEFAULT 0,
  error_details TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Indexes utiles
CREATE INDEX IF NOT EXISTS idx_automation_logs_timestamp_utc ON automation_logs (timestamp_utc);
CREATE INDEX IF NOT EXISTS idx_automation_logs_scenario_id ON automation_logs (scenario_id);

-- Note : l'enregistrement des logs reste inchangé : utilisez toujours `imt_id` en conflit pour l'upsert.
