export const m270AnswerClaim = `
ALTER TABLE open_questions ADD COLUMN answer_waited_at INTEGER;
ALTER TABLE open_questions ADD COLUMN answer_claimed_at INTEGER;
ALTER TABLE open_questions ADD COLUMN answer_claimed_by TEXT;
ALTER TABLE open_questions ADD COLUMN answer_failed_at INTEGER;
ALTER TABLE open_questions ADD COLUMN answer_error TEXT;

CREATE VIEW undelivered_answers AS
SELECT q.id, q.session_id, q.created_by_agent_id, q.answer_claimed_at
FROM open_questions q
LEFT JOIN live_agents a ON a.id = q.created_by_agent_id
WHERE q.status = 'answered'
  AND q.user_answer IS NOT NULL
  AND q.answer_delivered_at IS NULL
  AND (
    q.created_by_agent_id IS NULL
    OR (
      a.id IS NOT NULL
      AND a.done_at IS NULL
      AND (
        (
          a.status <> 'skipped'
          AND q.answer_waited_at >= COALESCE(q.answer_failed_at, 0)
        )
        OR (
          COALESCE(a.last_finished_at, 0) <= COALESCE(q.answer_failed_at, q.answered_at)
          AND (
            q.answer_claimed_at IS NOT NULL
            OR COALESCE(a.started_at, 0) <= COALESCE(q.answer_failed_at, q.answered_at)
          )
        )
      )
    )
  )
  AND (
    q.answer_failed_at IS NOT NULL
    OR q.answer_waited_at IS NOT NULL
    OR q.answer_claimed_at IS NOT NULL
    OR (
      q.answered_at > CAST(unixepoch('subsec') * 1000 AS INTEGER) - 604800000
      AND NOT EXISTS (
        SELECT 1 FROM live_agents n
        WHERE n.session_id = q.session_id
          AND n.id IS NOT q.created_by_agent_id
          AND n.started_at > q.answered_at
      )
    )
  );

CREATE VIEW unsent_answers AS
SELECT u.id, u.session_id, u.answer_claimed_at
FROM undelivered_answers u
WHERE NOT EXISTS (
  SELECT 1 FROM open_questions o
  WHERE o.session_id = u.session_id
    AND o.created_by_agent_id IS u.created_by_agent_id
    AND o.status = 'open'
);
`;
