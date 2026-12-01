export const m249AgentBranch = `
ALTER TABLE agents ADD COLUMN branch TEXT;
ALTER TABLE agents ADD COLUMN project_id TEXT;

UPDATE agents
   SET branch = (SELECT branch FROM session_worktrees WHERE id = agents.mount_id),
       project_id = (SELECT project_id FROM session_worktrees WHERE id = agents.mount_id)
 WHERE mount_id IS NOT NULL;
`;
