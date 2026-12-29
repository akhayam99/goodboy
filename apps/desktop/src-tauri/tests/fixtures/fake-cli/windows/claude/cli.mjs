import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { answerAside } from './answerAside.mjs';
import { askFirst } from './askFirst.mjs';
import { explain } from './explain.mjs';
import { handOver } from './handOver.mjs';
import { keepChildren } from './keepChildren.mjs';
import { onceHookOf } from './onceHookOf.mjs';
import { say } from './say.mjs';
import { sumUp } from './sumUp.mjs';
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
const ASKS = [
  { words: 'Watch the ledger', run: keepChildren },
  { words: 'Run the checks', run: handOver },
];
const CALLS = join(import.meta.dirname, 'calls.jsonl');

const heard = async () => {
  const parts = [];
  for await (const part of process.stdin) {
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
};

const isLead = ({ args }) =>
  args.includes('--tools') && args[args.indexOf('--tools') + 1].startsWith('Grep,Glob');

const hasHandedOver = () =>
  existsSync(CALLS) && readFileSync(CALLS, 'utf8').includes('"did":"hand over"');

const lastAskedOf = ({ prompt }) =>
  ASKS.map(({ words, run }) => ({ run, at: prompt.lastIndexOf(words) }))
    .filter(({ at }) => at >= 0)
    .sort((one, other) => other.at - one.at)[0]?.run ?? explain;

const turnOf = ({ args, prompt, hook }) => {
  if (hook !== null) {
    return takeTheYes;
  }
  if (!isLead({ args })) {
    return askFirst;
  }
  const asked = lastAskedOf({ prompt });
  return asked === handOver && hasHandedOver() ? sumUp : asked;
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
  await turnOf({ args, prompt, hook })({ note, hook });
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
