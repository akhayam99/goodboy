import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { answerAside } from './answerAside.mjs';
import { askFirst } from './askFirst.mjs';
import { explain } from './explain.mjs';
import { keepChildren } from './keepChildren.mjs';
import { onceHookOf } from './onceHookOf.mjs';
import { say } from './say.mjs';
import { takeTheYes } from './takeTheYes.mjs';

const VERSION = '2.1.321 (Claude Code)';
const HELP = [
  '--add-dir <directories...>',
  '--disallowedTools <tools...>',
  '--include-partial-messages',
  '--permission-mode <mode>',
  '--tools <tools...>',
];
const ACCOUNT = {
  loggedIn: true,
  email: 'avery@harborline.test',
  subscriptionType: 'max',
  loginExpiresAt: '2027-12-12T09:00:00Z',
};
const CALLS = join(import.meta.dirname, 'calls.jsonl');

const heard = async () => {
  const parts = [];
  for await (const part of process.stdin) {
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
};

const turnOf = ({ prompt, hook }) => {
  if (hook !== null) {
    return takeTheYes;
  }
  if (prompt.includes('Run the checks')) {
    return askFirst;
  }
  return prompt.includes('Watch the ledger') ? keepChildren : explain;
};

const turn = async ({ args }) => {
  const prompt = await heard();
  const hook = onceHookOf({ args });
  const isStream = args.includes('stream-json');
  const note = (more) => {
    const call = { pid: process.pid, folder: process.cwd(), args, prompt, isStream, ...more };
    appendFileSync(CALLS, `${JSON.stringify(call)}\n`);
  };
  if (!isStream) {
    await answerAside({ note, args, prompt });
    return;
  }
  say({
    type: 'system',
    subtype: 'init',
    session_id: `sess-northwind-${process.pid}`,
    model: 'claude-sonnet-5-5',
    tools: ['Read', 'Edit', 'Write', 'Bash'],
  });
  await turnOf({ prompt, hook })({ note, hook });
};

const main = async () => {
  const args = process.argv.slice(2);
  switch (args[0]) {
    case '--version':
      process.stdout.write(`${VERSION}\n`);
      return;
    case '--help':
      process.stdout.write(`Options:\n${HELP.map((line) => `  ${line}\n`).join('')}`);
      return;
    case 'auth':
      process.stdout.write(`${JSON.stringify(ACCOUNT)}\n`);
      return;
    default:
      await turn({ args });
  }
};

await main();
