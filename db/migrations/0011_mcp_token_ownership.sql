ALTER TABLE mcp_tokens ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES users(id) ON DELETE CASCADE;
UPDATE mcp_tokens SET owner_id=(SELECT id FROM users WHERE role='admin' ORDER BY created_at LIMIT 1) WHERE owner_id IS NULL;
CREATE INDEX IF NOT EXISTS mcp_tokens_owner_created_idx ON mcp_tokens(owner_id,created_at DESC);
