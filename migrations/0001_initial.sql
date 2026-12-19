CREATE TABLE IF NOT EXISTS config (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  must_change INTEGER NOT NULL DEFAULT 1,
  display_name TEXT NOT NULL DEFAULT 'Administrador',
  avatar TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL UNIQUE,
  points INTEGER NOT NULL DEFAULT 0 CHECK(points >= 0),
  redemptions INTEGER NOT NULL DEFAULT 0 CHECK(redemptions >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived','trash')),
  previous_status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS customers_status_idx ON customers(status,created_at);
CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  delta INTEGER NOT NULL DEFAULT 0,
  balance INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS history_customer_idx ON history(customer_id,id DESC);
CREATE TRIGGER IF NOT EXISTS points_history AFTER UPDATE OF points,redemptions ON customers
WHEN OLD.points != NEW.points OR OLD.redemptions != NEW.redemptions
BEGIN
  INSERT INTO history(customer_id,action,delta,balance)
  VALUES(NEW.id, CASE WHEN NEW.redemptions > OLD.redemptions THEN 'redeem'
    WHEN NEW.points > OLD.points THEN 'add' ELSE 'remove' END,
    NEW.points-OLD.points,NEW.points);
END;
CREATE TABLE IF NOT EXISTS login_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
