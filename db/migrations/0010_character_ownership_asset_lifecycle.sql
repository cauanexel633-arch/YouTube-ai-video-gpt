-- Character ownership and asset lifecycle controls.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES users(id) ON DELETE CASCADE;
UPDATE characters SET owner_id=(SELECT id FROM users WHERE role='admin' ORDER BY created_at ASC LIMIT 1) WHERE owner_id IS NULL;
CREATE INDEX IF NOT EXISTS characters_owner_name_idx ON characters(owner_id,name);
CREATE INDEX IF NOT EXISTS characters_owner_updated_idx ON characters(owner_id,version DESC);
ALTER TABLE assets ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS assets_active_production_idx ON assets(production_id,created_at DESC) WHERE deleted_at IS NULL;
