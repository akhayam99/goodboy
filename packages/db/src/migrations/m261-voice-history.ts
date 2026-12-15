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
`;
