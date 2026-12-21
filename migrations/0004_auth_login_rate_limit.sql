-- Rate limit durável para proteger a senha provisória simples de primeiro acesso.
CREATE TABLE IF NOT EXISTS auth_login_attempts (
  id TEXT PRIMARY KEY,
  username_key TEXT NOT NULL,
  ip_key TEXT NOT NULL,
  attempted_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_username
  ON auth_login_attempts(username_key, attempted_at);
CREATE INDEX IF NOT EXISTS idx_auth_login_attempts_ip
  ON auth_login_attempts(ip_key, attempted_at);
