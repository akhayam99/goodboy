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
import { soloOrderOf } from './soloOrderOf';
import { runLoopEval } from './testing/runLoopEval';
import type { EvalCase } from './voiceEvalTypes';

type Params = {
  readonly evalCase: EvalCase;
};

type Call = {
  readonly tool: string;
  readonly args: { readonly [name: string]: unknown };
};

const KINDS = ['decided', 'said', 'noreport', 'nothing', 'off'];
const LANGS = ['en', 'it'];
const ORDERS = [
  { name: 'with no order', order: {} },
  { name: 'with the order of a live run', order: { order: soloOrderOf({ ids: ['anthropic'] }) } },
];
const IDS = KINDS.flatMap((kind) => LANGS.map((lang) => `meetings-${kind}-${lang}`));

const QUERIES: Readonly<Record<string, string>> = {
  decided: 'payout export',
  said: 'audit',
  nothing: 'holiday calendar',
};

const modelOf = ({ evalCase }: Params): EvalModel => {
  const kind = evalCase.id.split('-')[1] ?? '';
  const query = QUERIES[kind];
  let round = 0;
  const answer = (call: Call): string => JSON.stringify({ calls: [call] });
  return async ({ userMessage }) => {
    round += 1;
    if (round === 1) {
      const args = query === undefined ? {} : { query };
      return answer({ tool: 'look.meetings', args });
    }
    const title = kind === 'noreport' ? 'Northwind planning' : 'Harborline weekly';
    const row = userMessage.slice(0, userMessage.lastIndexOf(title));
    const handle = /"meeting":"(mt\d+)"[^{}]*$/u.exec(row)?.[1];
    if (round === 2 && kind === 'said') {
      return answer({
        tool: 'look.said',
        args: { meeting: { handle }, query: 'audit', why: 'whoSaid' },
      });
    }
    if (round === 2 && kind !== 'nothing') {
      return answer({ tool: 'look.report', args: { meeting: { handle }, part: 'decisions' } });
    }
    const read = userMessage.slice(userMessage.lastIndexOf('"text"'));
    return answer({
      tool: 'say',
      args: { text: read.replace(/[^\w ',:.-]+/gu, ' ').slice(0, 900) },
    });
  };
};

it.each(ORDERS)(
  'gives each question on the meetings its answer when the model reads as it should, $name',
  async ({ order }) => {
    const store = await importStore();
    const commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
    const cases = readVoiceEval().cases.filter(({ id }) => id.startsWith('meetings-'));

    expect(cases.map(({ id }) => id).sort()).toEqual([...IDS].sort());

    const rows = await runLoopEval({ store, commands, cases, modelOf, ...order });

    expect(
      rows.map(({ evalCase, grade }) => ({ id: evalCase.id, problems: grade.problems })),
    ).toEqual(cases.map(({ id }) => ({ id, problems: [] })));
  },
  120_000,
);
