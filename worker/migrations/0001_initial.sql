CREATE TABLE IF NOT EXISTS users (
  nim TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','student')),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS single_admin ON users(role) WHERE role='admin';
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  nim TEXT NOT NULL REFERENCES users(nim) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS counters (
  scope TEXT NOT NULL,
  period TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(scope,period)
);
CREATE TABLE IF NOT EXISTS progress (
  nim TEXT NOT NULL REFERENCES users(nim) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  score INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(nim, topic)
);
