export const m271AnswerClaim = `
ALTER TABLE open_questions ADD COLUMN answer_claimed_at INTEGER;
ALTER TABLE open_questions ADD COLUMN answer_claimed_by TEXT;
`;
