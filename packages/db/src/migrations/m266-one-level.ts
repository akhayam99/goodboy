export const m266OneLevel = `
UPDATE workspaces
   SET workflow_rules = json_remove(workflow_rules, '$.autonomy')
 WHERE json_valid(workflow_rules)
   AND json_type(workflow_rules, '$.autonomy') IS NOT NULL;
`;
