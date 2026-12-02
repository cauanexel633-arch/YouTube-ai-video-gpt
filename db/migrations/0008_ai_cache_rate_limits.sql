CREATE TABLE IF NOT EXISTS ai_response_cache(cache_key text PRIMARY KEY,response jsonb NOT NULL,expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS ai_response_cache_expiry_idx ON ai_response_cache(expires_at);
CREATE TABLE IF NOT EXISTS provider_rate_limits(provider text NOT NULL,window_start timestamptz NOT NULL,request_count integer NOT NULL DEFAULT 0,PRIMARY KEY(provider,window_start));
