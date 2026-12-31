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

const KINDS = ['draft', 'found', 'named', 'nothing', 'off', 'private'];
const LOOKS: { readonly [kind: string]: Call['args'] } = {
  nothing: { query: 'holiday' },
  named: { show: 'named', range: 'today' },
  plain: { show: 'named', range: 'today' },
};
const LANGS = ['en', 'it'];
const ORDERS = [
  { name: 'with no order', order: {} },
  { name: 'with the order of a live run', order: { order: soloOrderOf({ ids: ['anthropic'] }) } },
];
const ASKED_OF_FIDO = 'asks-plain-';
const IDS = [
  ...KINDS.flatMap((kind) => LANGS.map((lang) => `threads-${kind}-${lang}`)),
  ...LANGS.map((lang) => `${ASKED_OF_FIDO}${lang}`),
];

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
      return answer({ tool: 'look.threads', args: LOOKS[evalCase.id.split('-')[1] ?? ''] ?? {} });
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

it.each(ORDERS)(
  'gives each question on Slack its answer when the model reads as it should, $name',
  async ({ order }) => {
    const store = await importStore();
    const commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
    const cases = readVoiceEval().cases.filter(
      ({ id }) => id.startsWith('threads-') || id.startsWith(ASKED_OF_FIDO),
    );

    expect(cases.map(({ id }) => id).sort()).toEqual([...IDS].sort());

    const prompts: Array<string> = [];
    const places = new Map<string, string>();
    const rows = await runLoopEval({
      store,
      commands,
      cases,
      modelOf: ({ evalCase }) => {
        const model = modelOf({ evalCase });
        return async (prompt) => {
          prompts.push(prompt.systemPrompt, prompt.userMessage);
          places.set(evalCase.id, /Place on screen: (.*)/u.exec(prompt.userMessage)?.[1] ?? '');
          return model(prompt);
        };
      },
      ...order,
    });

    expect(
      rows.map(({ evalCase, grade }) => ({ id: evalCase.id, problems: grade.problems })),
    ).toEqual(cases.map(({ id }) => ({ id, problems: [] })));
    expect(places.get('threads-private-en')).toBe('team');
    expect(places.get('threads-found-en')).toBe('home');
    expect(places.get('asks-plain-en')).toBe('team');
    expect(prompts.join('\n')).toContain('refund job');
    expect(prompts.join('\n')).not.toMatch(/two of us|acme offer|acme-offer/iu);
  },
  120_000,
);
