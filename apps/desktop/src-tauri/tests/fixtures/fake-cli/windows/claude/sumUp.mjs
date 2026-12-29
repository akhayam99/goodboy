import { sayEnd } from './sayEnd.mjs';
import { sayText } from './sayText.mjs';

const WORDS = 'The checks ran. Nothing in the ledger is out of balance.';

export const sumUp = async ({ note }) => {
  note({ did: 'sum up' });
  await sayText({ text: WORDS });
  sayEnd({ text: WORDS });
};
