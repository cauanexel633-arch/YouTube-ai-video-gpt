CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS production_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL,
  target_duration_minutes SMALLINT NOT NULL DEFAULT 8 CHECK (target_duration_minutes BETWEEN 1 AND 30),
  target_age VARCHAR(40) NOT NULL DEFAULT '4–8 anos',
  visual_style VARCHAR(80) NOT NULL DEFAULT 'Cartoon 2D original',
  source VARCHAR(20) NOT NULL DEFAULT 'dashboard' CHECK (source IN ('dashboard','mcp','api')),
  status VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','planning','producing','rendering','review','completed','failed','cancelled')),
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  stage VARCHAR(80),
  result_json JSONB,
  preview_url TEXT,
  download_url TEXT,
  error_message TEXT,
  attempts SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS production_jobs_status_created_idx ON production_jobs(status, created_at);
CREATE INDEX IF NOT EXISTS production_jobs_created_idx ON production_jobs(created_at DESC);

CREATE TABLE IF NOT EXISTS characters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  visual_bible JSONB NOT NULL,
  rig_data JSONB,
  asset_manifest JSONB NOT NULL DEFAULT '{}'::jsonb,
  originality_notes TEXT NOT NULL,
  rights_status VARCHAR(24) NOT NULL DEFAULT 'internal_original',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(40) NOT NULL,
  version VARCHAR(30) NOT NULL DEFAULT '1.0.0',
  instructions TEXT NOT NULL,
  input_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  output_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mcp_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  scopes TEXT[] NOT NULL DEFAULT ARRAY['jobs:create','jobs:read'],
  last_used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS production_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
  child_safety_passed BOOLEAN NOT NULL DEFAULT FALSE,
  originality_passed BOOLEAN NOT NULL DEFAULT FALSE,
  voice_rights_verified BOOLEAN NOT NULL DEFAULT FALSE,
  music_rights_verified BOOLEAN NOT NULL DEFAULT FALSE,
  visual_rights_verified BOOLEAN NOT NULL DEFAULT FALSE,
  human_approved BOOLEAN NOT NULL DEFAULT FALSE,
  reviewer VARCHAR(120),
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
