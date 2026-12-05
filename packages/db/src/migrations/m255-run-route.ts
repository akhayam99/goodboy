export const m255RunRoute = `
ALTER TABLE agent_turn_spans ADD COLUMN route TEXT;
ALTER TABLE chat_messages ADD COLUMN route TEXT;
`;
