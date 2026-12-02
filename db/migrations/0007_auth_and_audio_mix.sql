ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE productions ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS productions_owner_created_idx ON productions(owner_id,created_at DESC);
CREATE TABLE IF NOT EXISTS user_sessions(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_sessions_user_idx ON user_sessions(user_id,expires_at);
ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS license_name text;
ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS license_url text;
ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'generated';
ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS start_seconds numeric NOT NULL DEFAULT 0;
ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS duration_seconds numeric;
ALTER TABLE audio_tracks ADD COLUMN IF NOT EXISTS gain_db numeric NOT NULL DEFAULT 0;
