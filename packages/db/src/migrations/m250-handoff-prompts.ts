export const m250HandoffPrompts = `
CREATE TABLE handoff_prompts (
  hash TEXT PRIMARY KEY,
  text TEXT NOT NULL
);

INSERT INTO handoff_prompts (hash, text)
SELECT 'legacy-' || MIN(rowid), sent_system
  FROM agent_handoffs
 WHERE sent_system IS NOT NULL
 GROUP BY sent_system;

ALTER TABLE agent_handoffs ADD COLUMN sent_system_hash TEXT REFERENCES handoff_prompts(hash) ON DELETE RESTRICT;

UPDATE agent_handoffs
   SET sent_system_hash = (SELECT hash FROM handoff_prompts WHERE text = agent_handoffs.sent_system)
 WHERE sent_system IS NOT NULL;

ALTER TABLE agent_handoffs DROP COLUMN sent_system;

DROP TABLE resolve_session_settings;
`;
