ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
UPDATE users SET role='admin' WHERE id=(SELECT id FROM users ORDER BY created_at ASC LIMIT 1) AND NOT EXISTS(SELECT 1 FROM users WHERE role='admin');
CREATE INDEX IF NOT EXISTS users_role_idx ON users(role);
