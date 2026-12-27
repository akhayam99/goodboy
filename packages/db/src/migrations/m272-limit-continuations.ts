export const m272LimitContinuations = `
CREATE TABLE limit_continuations (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  reset_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'offered' CHECK (state IN ('offered', 'scheduled', 'starting')),
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  automatic_starts INTEGER NOT NULL DEFAULT 0,
  claimed_launch TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (agent_id)
);
CREATE INDEX idx_limit_continuations_session ON limit_continuations (session_id);
CREATE INDEX idx_limit_continuations_state_reset ON limit_continuations (state, reset_at);
`;
