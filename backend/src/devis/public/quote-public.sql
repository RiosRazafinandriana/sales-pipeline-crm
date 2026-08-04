alter table if exists devis
  add column if not exists public_token_hash text,
  add column if not exists public_token_encrypted text,
  add column if not exists public_token_expires_at timestamptz,
  add column if not exists public_viewed_at timestamptz,
  add column if not exists public_accepted_at timestamptz,
  add column if not exists public_rejected_at timestamptz,
  add column if not exists public_rejection_reason text,
  add column if not exists signed_at timestamptz,
  add column if not exists rejected_at timestamptz,
  add column if not exists rejection_reason text;

create unique index if not exists devis_public_token_hash_idx
  on devis (public_token_hash)
  where public_token_hash is not null;
