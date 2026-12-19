vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { voiceWarmPool } from '../../../store/slices/voice/warm/voiceWarmPool';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { createWarmCli, type WarmCli } from './createWarmCli';
import { loopReportOf } from './loopReportOf';
import { readVoiceEval } from './readVoiceEval';
import { readVoiceReplay } from './readVoiceReplay';
import { replayModelOf } from './replayModelOf';
import { fakeWarmChild, type FakeShape } from './testing/fakeWarmChild';
import { runLoopEval } from './testing/runLoopEval';

const REPLAY = readVoiceReplay();
const CASE_ID = 'loop-03';

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let warm: WarmCli | null = null;

type Params = {
  readonly shape: FakeShape;
};

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(() => {
  voiceWarmPool.close();
  warm?.closeAll();
  vi.restoreAllMocks();
});

const runOn = async ({ shape }: Params) => {
  const recorded = replayModelOf({ replay: REPLAY, caseId: CASE_ID });
  const answers: Array<string> = [];
  for (let turn = 0; turn < 8; turn += 1) {
    try {
      answers.push(await recorded({ systemPrompt: '', userMessage: '' }));
    } catch {
      break;
    }
  }
  let next = 0;
  const scripted = createWarmCli({
    spawnChild: () =>
      fakeWarmChild({
        shape,
        textOf: () => {
          const text = answers[next] ?? '';
          next += 1;
          return text;
        },
      }),
  });
  warm = scripted;
  const rows = await runLoopEval({
    store,
    commands,
    cases: readVoiceEval().cases.filter((evalCase) => evalCase.id === CASE_ID),
    modelOf: () => async () => {
      throw new Error('the one-shot model must not run when the warm client answers');
    },
    warm: scripted,
  });
  return { rows, scripted };
};

describe('the loop eval on the warm client', () => {
  it('drives the warm process for every round and reports start, first byte and total', async () => {
    const { rows, scripted } = await runOn({ shape: 'ok' });

    expect(rows[0]?.grade.problems).toEqual([]);
    expect(rows[0]?.grade.isPass).toBe(true);
    expect(rows[0]?.observed.warmFailures).toEqual([]);
    expect(rows[0]?.observed.timings).toHaveLength(rows[0]?.observed.roundMs.length ?? -1);
    expect(scripted.calls().length).toBe(rows[0]?.observed.roundMs.length);
    const report = loopReportOf({ rows });
    expect(report[0]).toMatch(/warm start\/first\/total \[/u);
    expect(report.find((line) => line.startsWith('warm rounds'))).toMatch(
      /^warm rounds 2, failed 0, start p50 \d+ ms/u,
    );
  });

  it('fails the case and the report when a warm answer is empty', async () => {
    const { rows } = await runOn({ shape: 'empty' });

    expect(rows[0]?.grade.isPass).toBe(false);
    expect(rows[0]?.observed.warmFailures[0]).toBe('warm ask came back empty');
    const report = loopReportOf({ rows });
    expect(report[0]).toContain('FAIL loop-03');
    expect(report[0]).toContain('warm failed');
    expect(report.find((line) => line.startsWith('warm rounds'))).toContain('failed 1');
  });

  it('fails the case when the warm process errors', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rows } = await runOn({ shape: 'error' });

    expect(rows[0]?.grade.isPass).toBe(false);
    expect(rows[0]?.observed.warmFailures.join(' ')).toContain('warm ask error');
  });
});
