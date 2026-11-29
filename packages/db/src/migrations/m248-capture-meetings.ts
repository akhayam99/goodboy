export const m248CaptureMeetings = `
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS reminders_new;

CREATE TABLE meetings (
  id TEXT PRIMARY KEY,
  source_id TEXT REFERENCES calendar_sources(id) ON DELETE SET NULL,
  event_uid TEXT NOT NULL CHECK (length(event_uid) > 0),
  occurrence_date INTEGER NOT NULL,
  title_snapshot TEXT NOT NULL,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  ask_can_read INTEGER NOT NULL DEFAULT 0 CHECK (ask_can_read IN (0, 1)),
  keep_until INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (source_id, event_uid, occurrence_date)
);

CREATE UNIQUE INDEX idx_meetings_unbound
  ON meetings(event_uid, occurrence_date) WHERE source_id IS NULL;
CREATE INDEX idx_meetings_start ON meetings(start_at);

CREATE TRIGGER meetings_survive_their_source BEFORE DELETE ON calendar_sources
BEGIN
  UPDATE meetings SET event_uid = event_uid || '#' || id
  WHERE source_id = old.id
    AND EXISTS (
      SELECT 1 FROM meetings AS unbound
      WHERE unbound.source_id IS NULL
        AND unbound.event_uid = meetings.event_uid
        AND unbound.occurrence_date = meetings.occurrence_date
    );
END;

CREATE TABLE meeting_captures (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('recording', 'paused', 'stopping', 'stopped', 'failed')),
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  engine TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX idx_meeting_captures_meeting ON meeting_captures(meeting_id);

CREATE TABLE meeting_segments (
  id TEXT PRIMARY KEY,
  capture_id TEXT NOT NULL REFERENCES meeting_captures(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('mic', 'call')),
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL,
  text TEXT NOT NULL,
  confidence REAL,
  speaker_key TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (capture_id, seq)
);

CREATE TABLE meeting_speakers (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  speaker_key TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (meeting_id, speaker_key)
);

CREATE TABLE meeting_reports (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL UNIQUE REFERENCES meetings(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  words_sent INTEGER NOT NULL CHECK (words_sent >= 0),
  summary TEXT NOT NULL,
  decisions_json TEXT NOT NULL CHECK (json_valid(decisions_json) AND json_type(decisions_json) = 'array'),
  actions_json TEXT NOT NULL CHECK (json_valid(actions_json) AND json_type(actions_json) = 'array'),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE reminders_new (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (length(trim(text)) > 0),
  trigger_kind TEXT NOT NULL CHECK (trigger_kind IN ('time', 'ci_green', 'agent_done', 'call_end', 'none')),
  due_at INTEGER,
  target_kind TEXT CHECK (target_kind IN ('session', 'pull_request', 'event')),
  target_id TEXT,
  snoozed_until INTEGER,
  done_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'reminder' CHECK (kind IN ('reminder', 'todo', 'note')),
  body TEXT NOT NULL DEFAULT '',
  offset_ms INTEGER,
  meeting_id TEXT REFERENCES meetings(id) ON DELETE SET NULL,
  repo_path TEXT,
  CHECK ((target_kind IS NULL) = (target_id IS NULL)),
  CHECK (trigger_kind <> 'time' OR due_at IS NOT NULL),
  CHECK (trigger_kind <> 'ci_green' OR target_kind IS 'pull_request'),
  CHECK (trigger_kind <> 'agent_done' OR target_kind IS 'session'),
  CHECK (trigger_kind <> 'call_end' OR target_kind IS 'event')
);

INSERT INTO reminders_new
  (id, workspace_id, text, trigger_kind, due_at, target_kind, target_id, snoozed_until,
   done_at, created_at, updated_at)
  SELECT id, workspace_id, text, trigger_kind, due_at, target_kind, target_id, snoozed_until,
   done_at, created_at, updated_at
  FROM reminders;

DROP TABLE reminders;
ALTER TABLE reminders_new RENAME TO reminders;

DROP INDEX IF EXISTS idx_reminders_workspace;
DROP INDEX IF EXISTS idx_reminders_meeting;
CREATE INDEX idx_reminders_workspace ON reminders(workspace_id, done_at, due_at);
CREATE INDEX idx_reminders_meeting ON reminders(meeting_id) WHERE meeting_id IS NOT NULL;

PRAGMA foreign_key_check;
PRAGMA foreign_keys = ON;
`;
