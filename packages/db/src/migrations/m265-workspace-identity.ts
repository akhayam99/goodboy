export const m265WorkspaceIdentity = `
ALTER TABLE workspaces ADD COLUMN description TEXT;
ALTER TABLE workspaces ADD COLUMN audience TEXT
  CHECK (audience IN ('client', 'team', 'personal'));
`;
