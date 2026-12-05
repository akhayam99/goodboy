export const m253ChatsAnyProvider = `
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS chats_new;

CREATE TABLE chats_new (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  title TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  pinned_at INTEGER NULL,
  archived_at INTEGER NULL,
  last_activity_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  effort TEXT NULL,
  session_id TEXT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

INSERT INTO chats_new
  (id, workspace_id, title, provider, model, pinned_at, archived_at, last_activity_at,
   created_at, updated_at, effort, session_id)
  SELECT id, workspace_id, title, provider, model, pinned_at, archived_at, last_activity_at,
   created_at, updated_at, effort, session_id
  FROM chats;

DROP TABLE chats;
ALTER TABLE chats_new RENAME TO chats;

DROP INDEX IF EXISTS idx_chats_workspace_activity;
DROP INDEX IF EXISTS idx_chats_session_activity;
CREATE INDEX idx_chats_workspace_activity ON chats (workspace_id, archived_at, last_activity_at);
CREATE INDEX idx_chats_session_activity ON chats (session_id, last_activity_at);

PRAGMA foreign_key_check;
PRAGMA foreign_keys = ON;
`;
