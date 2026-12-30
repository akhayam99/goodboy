import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { sayText } from './sayText.mjs';

const CHILD = join(import.meta.dirname, 'child.mjs');
const GENERATIONS_BELOW = 2;

export const keepChildren = async ({ note }) => {
  const child = spawn(process.execPath, [CHILD, String(GENERATIONS_BELOW)], {
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  });
  const ended = new Promise((done) => child.once('exit', done));
  const ids = [process.pid];
  child.stdout.setEncoding('utf8');
  for await (const text of child.stdout) {
    ids.push(...text.trim().split('\n').map(Number));
    if (ids.length > GENERATIONS_BELOW) {
      break;
    }
  }
  note({ did: 'keep children', ids });
  await sayText({ text: 'Watching the ledger. I stay until you stop me.' });
  await ended;
};
