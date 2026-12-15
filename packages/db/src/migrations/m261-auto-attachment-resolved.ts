export const m261AutoAttachmentResolved = `
CREATE TABLE auto_attachment_resolved (
  id TEXT PRIMARY KEY,
  tree_id TEXT NOT NULL REFERENCES auto_trees(id) ON DELETE CASCADE,
  attachment_id TEXT NOT NULL,
  resolved_by TEXT NOT NULL,
  delegation_id TEXT REFERENCES auto_delegations(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (tree_id, attachment_id)
);
`;
