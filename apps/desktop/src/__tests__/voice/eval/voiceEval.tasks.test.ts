// @vitest-environment happy-dom
vi.mock('../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { expect, it, vi } from 'vitest';
import { importStore } from '../../../store/storyHarness';
import type { EvalModel } from './loopEvalTypes';
import { readVoiceEval } from './readVoiceEval';
import { runLoopEval } from './testing/runLoopEval';

type Ask = {
  readonly query: string;
  readonly gloss?: string;
  readonly tracker?: string;
};

type Params = {
  readonly ask: Ask;
  readonly isOpened: boolean;
};

const CARD = 'the new payout card';
const FOOTER = 'the invoice footer';

const ASKS: Readonly<Record<string, Ask>> = {
  'tasks-sentry-en': { query: CARD, tracker: 'Sentry' },
  'tasks-sentry-it': {
    query: 'la nuova card dei pagamenti',
    gloss: CARD,
    tracker: 'Sentry',
  },
  'tasks-linear-en': { query: 'payouts card', tracker: 'Linear' },
  'tasks-linear-it': { query: 'card dei pagamenti', gloss: 'payouts card', tracker: 'Linear' },
  'tasks-often-en': { query: 'payout card error', tracker: 'Sentry' },
  'tasks-often-it': {
    query: "l'errore della card dei pagamenti",
    gloss: 'payout card error',
    tracker: 'Sentry',
  },
  'tasks-nothing-en': { query: FOOTER, tracker: 'Sentry' },
  'tasks-nothing-it': { query: 'il fondo delle fatture', gloss: FOOTER, tracker: 'Sentry' },
};

const OFTEN: ReadonlyArray<string> = ['tasks-often-en', 'tasks-often-it'];

const readerOf = ({ ask, isOpened }: Params): EvalModel => {
  let round = 0;
  let handle: string | undefined;
  return async ({ userMessage }) => {
    round += 1;
    if (round === 1) {
      return JSON.stringify({ calls: [{ tool: 'look.tasks', args: ask }] });
    }
    handle ??= /"task":"(t\d+)"/u.exec(userMessage)?.[1];
    if (round === 2 && isOpened) {
      return JSON.stringify({ calls: [{ tool: 'look.task', args: { task: { handle } } }] });
    }
    const read = userMessage.slice(userMessage.lastIndexOf('"text"'));
    const text = read.replace(/[^\w ,:.-]+/gu, ' ').slice(0, 1500);
    const target = handle === undefined ? {} : { target: { handle } };
    return JSON.stringify({ calls: [{ tool: 'say', args: { text, ...target } }] });
  };
};

it.each([
  ['only searches', false],
  ['opens the error too', true],
])(
  'gives each question its answer when the model %s',
  async (_name, isOpening) => {
    const store = await importStore();
    const commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
    const cases = readVoiceEval().cases.filter(({ id }) => id.startsWith('tasks-'));

    expect(cases.map(({ id }) => id).sort()).toEqual(Object.keys(ASKS).sort());

    const rows = await runLoopEval({
      store,
      commands,
      cases,
      modelOf: ({ evalCase }) =>
        readerOf({
          ask: ASKS[evalCase.id] ?? { query: '' },
          isOpened: isOpening && OFTEN.includes(evalCase.id),
        }),
    });

    expect(
      rows.map(({ evalCase, grade }) => ({ id: evalCase.id, problems: grade.problems })),
    ).toEqual(cases.map(({ id }) => ({ id, problems: [] })));
  },
  120_000,
);
