export const m261VoiceHistory = `
CREATE TABLE voice_history (
  id TEXT PRIMARY KEY,
  said TEXT NOT NULL,
  language TEXT,
  source TEXT NOT NULL,
  outcome TEXT NOT NULL,
  status TEXT NOT NULL,
  steps TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_voice_history_created ON voice_history (created_at DESC, id);
CREATE TABLE voice_threads (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  focus TEXT NOT NULL DEFAULT '[]',
  turns TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX idx_voice_threads_workspace_updated ON voice_threads (workspace_id, updated_at DESC, id);
`;
