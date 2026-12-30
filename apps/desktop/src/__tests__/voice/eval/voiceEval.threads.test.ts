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
import type { EvalCase } from './voiceEvalTypes';

type Params = {
  readonly evalCase: EvalCase;
};

type Call = {
  readonly tool: string;
  readonly args: { readonly [name: string]: unknown };
};

const KINDS = ['draft', 'found', 'nothing', 'off', 'private'];
const LANGS = ['en', 'it'];
const IDS = KINDS.flatMap((kind) => LANGS.map((lang) => `threads-${kind}-${lang}`));

const modelOf = ({ evalCase }: Params): EvalModel => {
  const [step] = evalCase.plan;
  let round = 0;
  const answer = (call: Call): string =>
    JSON.stringify({ calls: [call], ...(step === undefined ? {} : { final: true }) });
  return async ({ userMessage }) => {
    round += 1;
    if (step !== undefined) {
      return answer({ tool: step.cmd, args: step.args ?? {} });
    }
    if (round === 1) {
      const query = evalCase.id.includes('nothing') ? { query: 'holiday' } : {};
      return answer({ tool: 'look.threads', args: query });
    }
    const handle = /"thread":"(th\d+)"/u.exec(userMessage)?.[1];
    if (round === 2 && evalCase.id.includes('found')) {
      return answer({ tool: 'look.thread', args: { thread: { handle } } });
    }
    const read = userMessage.slice(userMessage.lastIndexOf('look.thread'));
    return answer({
      tool: 'say',
      args: { text: read.replace(/[^\w ',:.-]+/gu, ' ').slice(0, 900) },
    });
  };
};

it('gives each question on Slack its answer when the model reads as it should', async () => {
  const store = await importStore();
  const commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
  const cases = readVoiceEval().cases.filter(({ id }) => id.startsWith('threads-'));

  expect(cases.map(({ id }) => id).sort()).toEqual([...IDS].sort());

  const rows = await runLoopEval({ store, commands, cases, modelOf });

  expect(
    rows.map(({ evalCase, grade }) => ({ id: evalCase.id, problems: grade.problems })),
  ).toEqual(cases.map(({ id }) => ({ id, problems: [] })));
}, 120_000);
