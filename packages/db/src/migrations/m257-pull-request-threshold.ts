type ColumnParams = {
  readonly column: string;
};

const storedAskOf = ({ column }: ColumnParams): string =>
  `json_valid(${column}) AND json_type(${column}) = 'object'
            AND json_extract(${column}, '$.pullRequest') = 'ask'`;

export const m257PullRequestThreshold = `
INSERT INTO workspace_values (workspace_id, key, value, updated_at)
SELECT w.id, 'reach.pullRequest', '"never"', CAST(strftime('%s', 'now') AS INTEGER) * 1000
  FROM workspaces w
 WHERE EXISTS (
         SELECT 1 FROM workspace_values pv
          WHERE pv.workspace_id = w.id AND pv.key = 'auto.permissions'
            AND ${storedAskOf({ column: 'pv.value' })}
       )
    OR EXISTS (
         SELECT 1 FROM auto_trees t
           JOIN sessions s ON s.id = t.session_id
          WHERE s.workspace_id = w.id
            AND ${storedAskOf({ column: 't.permissions' })}
       )
ON CONFLICT(workspace_id, key) DO NOTHING;

UPDATE workspace_values
   SET value = json_remove(value, '$.pullRequest')
 WHERE key = 'auto.permissions'
   AND json_valid(value) AND json_type(value) = 'object'
   AND json_type(value, '$.pullRequest') IS NOT NULL;

UPDATE auto_trees
   SET permissions = json_remove(permissions, '$.pullRequest')
 WHERE json_valid(permissions) AND json_type(permissions) = 'object'
   AND json_type(permissions, '$.pullRequest') IS NOT NULL;
`;
