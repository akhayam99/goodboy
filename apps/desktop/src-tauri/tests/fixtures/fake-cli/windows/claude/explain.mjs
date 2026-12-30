import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sayEnd } from './sayEnd.mjs';
import { sayText } from './sayText.mjs';
import { sayTool } from './sayTool.mjs';

const DONE =
  'Done: every entry of ledger-core has a debit and a credit, so the total is zero. Così è più chiaro.';

export const explain = async ({ note }) => {
  await sayText({ text: 'Reading the ledger-core notes first.' });
  const file = join(process.cwd(), 'README.md');
  sayTool({
    id: `toolu_note_${process.pid}`,
    name: 'Read',
    input: { file_path: file },
    answer: readFileSync(file, 'utf8'),
  });
  note({ did: 'explain' });
  await sayText({ text: DONE });
  sayEnd({ text: DONE });
};
