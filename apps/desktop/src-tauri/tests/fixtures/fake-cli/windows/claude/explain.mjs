import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sayEnd } from './sayEnd.mjs';
import { sayText } from './sayText.mjs';
import { sayTool } from './sayTool.mjs';

const NOTE = '# Entry format\n\nEach entry has a debit and a credit, così il totale è zero.\n';
const DONE =
  'Done: every entry of ledger-core has a debit and a credit, so the total is zero. Così è più chiaro.';

export const explain = async ({ note }) => {
  await sayText({ text: 'Reading the ledger-core notes first.' });
  const folder = join(process.cwd(), 'docs');
  const file = join(folder, 'entry-format.md');
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, NOTE);
  sayTool({
    id: `toolu_note_${process.pid}`,
    name: 'Write',
    input: { file_path: file, content: NOTE },
    answer: `File created successfully at: ${file}`,
  });
  note({ did: 'explain', file });
  await sayText({ text: DONE });
  sayEnd({ text: DONE });
};
