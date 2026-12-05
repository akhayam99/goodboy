const EXPORTED_RUN_IDS = `(
  SELECT sw.workflow_run_id FROM session_workflows sw
  WHERE COALESCE(sw.created_at, 0) < CAST(
      (SELECT value FROM settings WHERE key = 'workflow.older-runs-cutoff') AS INTEGER
    )
    AND EXISTS (
      SELECT 1 FROM settings exported
      WHERE exported.key = 'workflow.older-runs-exported:' || sw.session_id
    )
)`;

type UnlinkParams = {
  readonly table: string;
  readonly column: string;
};

const unlinkRuns = ({ table, column }: UnlinkParams): string =>
  `UPDATE ${table} SET ${column} = NULL WHERE ${column} IN ${EXPORTED_RUN_IDS};`;

export const m256DropExportedRuns = `
UPDATE goal_attachments
  SET session_id = (
        SELECT sw.session_id FROM session_workflows sw
        WHERE sw.workflow_run_id = goal_attachments.workflow_run_id
      ),
      workflow_run_id = NULL
  WHERE workflow_run_id IN ${EXPORTED_RUN_IDS};

${unlinkRuns({ table: 'agents', column: 'workflow_run_id' })}
${unlinkRuns({ table: 'open_questions', column: 'workflow_run_id' })}
${unlinkRuns({ table: 'session_artifacts', column: 'workflow_run_id' })}
${unlinkRuns({ table: 'agent_turn_spans', column: 'workflow_run_id' })}
${unlinkRuns({ table: 'artifact_provenance', column: 'source_workflow_run_id' })}
${unlinkRuns({ table: 'artifact_provenance', column: 'executing_workflow_run_id' })}
${unlinkRuns({ table: 'session_workflows', column: 'chain_after_run_id' })}

DELETE FROM session_workflows WHERE workflow_run_id IN ${EXPORTED_RUN_IDS};
`;
