export const m262DelegationSpawnedByRun = `
ALTER TABLE auto_delegations ADD COLUMN spawned_by_run_id TEXT;

UPDATE auto_delegations
   SET spawned_by_run_id = substr(request_id, 6)
 WHERE spawned_by_run_id IS NULL
   AND adopted = 0
   AND substr(request_id, 1, 5) = 'auto-'
   AND (
     EXISTS (
       SELECT 1 FROM auto_trees t
         JOIN agent_turn_spans s ON s.agent_id = t.root_agent_id
        WHERE t.id = auto_delegations.tree_id
          AND s.run_id = substr(auto_delegations.request_id, 6)
     )
     OR EXISTS (
       SELECT 1 FROM auto_outbox o
        WHERE o.tree_id = auto_delegations.tree_id
          AND o.accepted_run_id = substr(auto_delegations.request_id, 6)
     )
   );

UPDATE auto_delegations
   SET spawned_by_run_id = (
     SELECT s.run_id FROM auto_trees t
       JOIN agent_turn_spans s ON s.agent_id = t.root_agent_id
      WHERE t.id = auto_delegations.tree_id
        AND s.started_at <= auto_delegations.created_at
      ORDER BY s.started_at DESC, s.run_id DESC
      LIMIT 1
   )
 WHERE spawned_by_run_id IS NULL
   AND adopted = 0
   AND substr(request_id, 1, 9) <> 'continue-';
`;
