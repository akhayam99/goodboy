export const m268Mail = `
CREATE TABLE mail_accounts (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL,
  host TEXT NOT NULL,
  port INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX idx_mail_accounts_address ON mail_accounts (lower(address));
CREATE TABLE mail_workspace_accounts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES mail_accounts(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (workspace_id, account_id)
);
CREATE INDEX idx_mail_workspace_accounts_account ON mail_workspace_accounts (account_id);
CREATE TABLE mail_marks (
  id TEXT PRIMARY KEY,
  row_hash TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('done', 'later', 'seen')),
  last_mail_at INTEGER NOT NULL,
  until INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (row_hash, kind)
);
CREATE TABLE mail_hides (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('sender', 'pile', 'zone')),
  value TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (kind, value)
);
`;
