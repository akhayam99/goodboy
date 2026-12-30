vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { buildVoiceTurn, voiceToolsOf } from '@goodboy/core/voice';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { commandToolsOf } from '../../../features/voice/tools/commandToolsOf';
import { shortlistOf } from '../../../features/voice/shortlist/shortlistOf';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../store/storyHarness';
import { readVoiceEval } from './readVoiceEval';

const EVAL = readVoiceEval();
const MAX_MISS_RATE = 0.02;
const MAX_ROUND_CHARS = 14000;
const FULL_ROUND_CHARS = 65000;
const NAMES: ReadonlyArray<string> = [
  ...new Set(
    EVAL.fixture.sessions.flatMap((session) =>
      [session.project, session.branch].filter(
        (value): value is string => typeof value === 'string' && value !== '',
      ),
    ),
  ),
];

let commands: ReadonlyArray<AnyVoiceCommand>;

type PhraseParams = {
  readonly said: string;
  readonly on: string;
};

type Row = {
  readonly said: string;
  readonly on: string;
  readonly cmd: string;
  readonly listed: ReadonlyArray<string>;
};

const shortlistFor = ({ said, on }: PhraseParams): ReadonlyArray<string> =>
  shortlistOf({
    commands,
    utterance: said,
    place: on.startsWith('session') ? 'board' : on,
    isSessionOpen: on.startsWith('session'),
    focusKinds: [],
    names: NAMES,
  });

const rowsOf = (): ReadonlyArray<Row> =>
  EVAL.cases.flatMap((evalCase) =>
    evalCase.plan
      .filter((step) =>
        commands.some((command) => command.id === step.cmd && command.control === undefined),
      )
      .map((step) => ({
        said: evalCase.said,
        on: evalCase.on,
        cmd: step.cmd,
        listed: shortlistFor({ said: evalCase.said, on: evalCase.on }),
      })),
  );

beforeAll(async () => {
  await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

describe('the tool shortlist on the eval phrases', () => {
  it('keeps the expected tool of at least 98 percent of the planned steps', () => {
    const rows = rowsOf();
    const misses = rows.filter((row) => !row.listed.includes(row.cmd));

    const list = misses.map((row) => `${row.cmd} <- "${row.said}" (${row.on})`).join('\n');

    expect(rows.length).toBeGreaterThan(700);
    expect(misses.length / rows.length, list).toBeLessThanOrEqual(MAX_MISS_RATE);
  });

  it('never lists more than 25 tools', () => {
    for (const row of rowsOf()) {
      expect(row.listed.length).toBeLessThanOrEqual(25);
    }
  });

  it('keeps the longest first round, with every look on, far under the size of the full tool list', () => {
    const tools = voiceToolsOf({ doTools: commandToolsOf({ commands }) });
    const sizes = EVAL.cases.map((evalCase) => {
      const prompt = buildVoiceTurn({
        tools,
        shortlist: shortlistFor({ said: evalCase.said, on: evalCase.on }),
        screen: { place: 'board', titles: [] },
        utterance: evalCase.said,
        language: evalCase.lang,
        watches: [],
        openConfirm: null,
        round: 1,
        callsLeft: 8,
        results: [],
        isTainted: false,
      });
      return prompt.systemPrompt.length + prompt.userMessage.length;
    });

    expect(Math.max(...sizes)).toBeLessThan(MAX_ROUND_CHARS);
    expect(Math.max(...sizes)).toBeLessThan(FULL_ROUND_CHARS / 4);
  });
});
