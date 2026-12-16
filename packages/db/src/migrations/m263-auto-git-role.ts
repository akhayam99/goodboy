export const m263AutoGitRole = `
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS auto_delegations_new;

CREATE TABLE auto_delegations_new (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL,
  generation INTEGER NOT NULL CHECK (generation >= 1),
  request_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot >= 0),
  child_agent_id TEXT NOT NULL,
  first_attempt_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('scout', 'planner', 'investigator', 'reviewer', 'implementer', 'tester', 'docs', 'scribe', 'ci-fixer', 'rewriter', 'git')),
  request_json TEXT NOT NULL CHECK (json_valid(request_json) AND json_type(request_json) = 'object'),
  target_json TEXT NOT NULL CHECK (json_valid(target_json) AND json_type(target_json) = 'object'),
  routing_json TEXT NOT NULL CHECK (json_valid(routing_json) AND json_type(routing_json) = 'object'),
  state TEXT NOT NULL DEFAULT 'accepted' CHECK (
    state IN ('accepted', 'awaiting_confirm', 'starting', 'running', 'paused', 'settled')
  ),
  outcome TEXT CHECK (outcome IS NULL OR outcome IN ('completed', 'failed', 'blocked', 'stopped', 'timed_out')),
  reason TEXT,
  retry_of TEXT,
  revise_of TEXT,
  base_revision INTEGER CHECK (base_revision IS NULL OR base_revision >= 1),
  adopted INTEGER NOT NULL DEFAULT 0 CHECK (adopted IN (0, 1)),
  is_stopping INTEGER NOT NULL DEFAULT 0 CHECK (is_stopping IN (0, 1)),
  question_cycles INTEGER NOT NULL DEFAULT 0 CHECK (question_cycles >= 0),
  deadline_at INTEGER NOT NULL,
  result_json TEXT CHECK (result_json IS NULL OR json_valid(result_json)),
  created_at INTEGER NOT NULL,
  settled_at INTEGER,
  spawned_by_run_id TEXT,
  UNIQUE (tree_id, request_id, slot),
  CHECK ((state = 'settled') = (outcome IS NOT NULL)),
  CHECK (state <> 'settled' OR settled_at IS NOT NULL),
  FOREIGN KEY (tree_id) REFERENCES auto_trees(id) ON DELETE CASCADE,
  FOREIGN KEY (retry_of) REFERENCES auto_delegations(id) ON DELETE SET NULL
);

INSERT INTO auto_delegations_new
  (id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
   first_attempt_id, role, request_json, target_json, routing_json, state, outcome, reason,
   retry_of, revise_of, base_revision, adopted, is_stopping, question_cycles, deadline_at,
   result_json, created_at, settled_at, spawned_by_run_id)
  SELECT id, tree_id, generation, request_id, request_hash, batch_id, slot, child_agent_id,
   first_attempt_id, role, request_json, target_json, routing_json, state, outcome, reason,
   CASE WHEN retry_of IN (SELECT id FROM auto_delegations) THEN retry_of END,
   revise_of, base_revision, adopted, is_stopping, question_cycles, deadline_at,
   result_json, created_at, settled_at, spawned_by_run_id
  FROM auto_delegations;

DROP TABLE auto_delegations;
ALTER TABLE auto_delegations_new RENAME TO auto_delegations;

DROP INDEX IF EXISTS idx_auto_delegations_tree;
DROP INDEX IF EXISTS idx_auto_delegations_batch;
DROP INDEX IF EXISTS idx_auto_delegations_open_child;
DROP INDEX IF EXISTS idx_auto_delegations_child;
CREATE INDEX idx_auto_delegations_tree ON auto_delegations(tree_id, state);
CREATE INDEX idx_auto_delegations_batch ON auto_delegations(tree_id, batch_id);
CREATE UNIQUE INDEX idx_auto_delegations_open_child
  ON auto_delegations(child_agent_id) WHERE state <> 'settled';
CREATE INDEX idx_auto_delegations_child ON auto_delegations(child_agent_id);

DROP TABLE IF EXISTS auto_grants_new;

CREATE TABLE auto_grants_new (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES auto_trees(id) ON DELETE CASCADE,
  delegation_id TEXT REFERENCES auto_delegations(id) ON DELETE CASCADE,
  attempt_id TEXT REFERENCES auto_attempts(id) ON DELETE CASCADE,
  text_version TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('dependency', 'protected_file', 'pull_request', 'branch_delete')),
  subject TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'asked' CHECK (state IN ('asked', 'allowed', 'declined', 'used')),
  answered_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((attempt_id IS NULL) <> (text_version IS NULL)),
  CHECK ((kind = 'pull_request') = (text_version IS NOT NULL)),
  CHECK ((state = 'asked') = (answered_at IS NULL))
);

INSERT INTO auto_grants_new
  (id, tree_id, delegation_id, attempt_id, text_version, kind, subject, state, answered_at,
   created_at, updated_at)
  SELECT id, tree_id, delegation_id, attempt_id, text_version, kind, subject, state, answered_at,
   created_at, updated_at
  FROM auto_grants;

DROP TABLE auto_grants;
ALTER TABLE auto_grants_new RENAME TO auto_grants;

DROP INDEX IF EXISTS idx_auto_grants_tree;
DROP INDEX IF EXISTS idx_auto_grants_delegation;
DROP INDEX IF EXISTS idx_auto_grants_attempt;
DROP INDEX IF EXISTS idx_auto_grants_text;
CREATE INDEX idx_auto_grants_tree ON auto_grants(tree_id, state);
CREATE INDEX idx_auto_grants_delegation ON auto_grants(delegation_id) WHERE delegation_id IS NOT NULL;
CREATE UNIQUE INDEX idx_auto_grants_attempt
  ON auto_grants(attempt_id, kind, subject) WHERE attempt_id IS NOT NULL;
CREATE UNIQUE INDEX idx_auto_grants_text
  ON auto_grants(tree_id, subject, text_version) WHERE text_version IS NOT NULL;

PRAGMA foreign_key_check;
PRAGMA foreign_keys = ON;
`;
