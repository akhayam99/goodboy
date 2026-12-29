import { sayEnd } from './sayEnd.mjs';

const SUMMARY = {
  upserts: [],
  decisionOps: [],
  standing: 'The entry format is explained. Nothing is changed yet.',
};
const OUTCOME = 'The entry format of ledger-core is explained.';

export const answerAside = async ({ note, args, prompt }) => {
  note({ did: 'answer aside' });
  const isSummary = [...args, prompt].some((text) => text.includes('"upserts"'));
  sayEnd({ text: isSummary ? JSON.stringify(SUMMARY) : OUTCOME });
};
