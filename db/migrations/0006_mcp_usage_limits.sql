ALTER TABLE mcp_tokens ADD COLUMN IF NOT EXISTS usage_limit integer CHECK(usage_limit IS NULL OR usage_limit>0);
ALTER TABLE mcp_tokens ADD COLUMN IF NOT EXISTS usage_count integer NOT NULL DEFAULT 0 CHECK(usage_count>=0);
CREATE INDEX IF NOT EXISTS mcp_tokens_active_idx ON mcp_tokens(revoked_at,expires_at);
