export const m258BrowserWorkspaceTabs = `
PRAGMA foreign_keys = OFF;

DROP TABLE IF EXISTS browser_tabs_new;

CREATE TABLE browser_tabs_new (
  id TEXT PRIMARY KEY,
  session_id TEXT REFERENCES sessions(id) ON DELETE CASCADE,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK ((session_id IS NOT NULL) + (project_id IS NOT NULL) + (workspace_id IS NOT NULL) = 1)
);

INSERT INTO browser_tabs_new
  (id, session_id, project_id, workspace_id, url, title, position, created_at, updated_at)
  SELECT id, session_id, project_id, NULL, url, title, position, created_at, updated_at
  FROM browser_tabs;

DROP TABLE browser_tabs;
ALTER TABLE browser_tabs_new RENAME TO browser_tabs;

DROP INDEX IF EXISTS idx_browser_tabs_session;
DROP INDEX IF EXISTS idx_browser_tabs_project;
CREATE INDEX idx_browser_tabs_session ON browser_tabs(session_id, position);
CREATE INDEX idx_browser_tabs_project ON browser_tabs(project_id, position);
CREATE INDEX idx_browser_tabs_workspace ON browser_tabs(workspace_id, position);

PRAGMA foreign_key_check;
PRAGMA foreign_keys = ON;
`;
