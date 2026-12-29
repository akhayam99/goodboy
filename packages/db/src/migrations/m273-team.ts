const LEFT_CONFIG = `iif(json_valid(OLD.config), OLD.config, '{}')`;
const KEPT_CONFIG = `iif(json_valid(kept.config), kept.config, '{}')`;

type LeaveParams = {
  readonly table: string;
};

const leave = ({ table }: LeaveParams): string => `
  DELETE FROM ${table}
  WHERE source = OLD.provider
    AND team_id = json_extract(${LEFT_CONFIG}, '$.teamId')
    AND NOT EXISTS (
      SELECT 1 FROM integration_bindings kept
      WHERE kept.provider = OLD.provider
        AND json_extract(${KEPT_CONFIG}, '$.teamId') = ${table}.team_id
        AND (
          ifnull(json_extract(${KEPT_CONFIG}, '$.userId'), '') IN ('', ${table}.user_id)
          OR ifnull(json_extract(${LEFT_CONFIG}, '$.userId'), '') <> ${table}.user_id
        )
    );`;

export const m273Team = `
CREATE TABLE team_marks (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  team_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  thread_ts TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('seen', 'done', 'later', 'waiting')),
  last_ts TEXT NOT NULL,
  until INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (source, team_id, user_id, channel_id, thread_ts, kind)
);
CREATE TABLE team_channels (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  team_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  start_ts TEXT NOT NULL,
  read_ts TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (source, team_id, user_id, channel_id)
);
CREATE TABLE team_agent_writes (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  team_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  thread_ts TEXT NOT NULL,
  after_ts TEXT NOT NULL,
  read_ts TEXT NOT NULL,
  message_ts TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('reply', 'reaction')),
  emoji TEXT,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_team_agent_writes_channel
  ON team_agent_writes (source, team_id, user_id, channel_id);
CREATE TRIGGER team_rows_leave AFTER DELETE ON integration_bindings
WHEN OLD.provider = 'slack'
BEGIN${['team_marks', 'team_channels', 'team_agent_writes']
  .map((table) => leave({ table }))
  .join('')}
END;
`;
