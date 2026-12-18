export const m265VoiceTurns = `
CREATE TABLE voice_turns (
  id TEXT PRIMARY KEY,
  thread_id TEXT,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
  origin TEXT NOT NULL DEFAULT 'user',
  source TEXT NOT NULL,
  said TEXT NOT NULL,
  languages TEXT NOT NULL DEFAULT '[]',
  place TEXT NOT NULL DEFAULT '{"label":"","refs":[]}',
  status TEXT NOT NULL,
  outcome TEXT NOT NULL,
  is_tainted INTEGER NOT NULL DEFAULT 0,
  steps TEXT NOT NULL DEFAULT '[]',
  items TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_voice_turns_workspace_created ON voice_turns (workspace_id, created_at DESC, id);
CREATE TABLE voice_watches (
  id TEXT PRIMARY KEY,
  turn_id TEXT NOT NULL REFERENCES voice_turns(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  condition TEXT NOT NULL,
  then_step TEXT,
  state TEXT NOT NULL DEFAULT 'waiting',
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_voice_watches_workspace_state ON voice_watches (workspace_id, state, expires_at);
INSERT INTO voice_turns (id, source, said, languages, status, outcome, steps, created_at, updated_at)
SELECT id, source, said,
  CASE WHEN language IS NULL THEN '[]' ELSE json_array(language) END,
  status, outcome, steps, created_at, updated_at
FROM voice_history
ORDER BY created_at DESC, id DESC
LIMIT 200;
`;
