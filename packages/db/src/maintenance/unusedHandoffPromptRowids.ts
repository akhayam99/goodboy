export const UNUSED_HANDOFF_PROMPT_ROWIDS = `SELECT rowid FROM handoff_prompts
   WHERE hash IS NULL
      OR hash NOT IN (
        SELECT sent_system_hash FROM agent_handoffs WHERE sent_system_hash IS NOT NULL
      )
   LIMIT ?`;
