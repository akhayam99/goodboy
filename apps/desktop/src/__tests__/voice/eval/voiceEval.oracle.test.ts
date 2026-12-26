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

import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { oracleModelOf } from './oracleModelOf';
import { readVoiceEval } from './readVoiceEval';
import { runLoopEval } from './testing/runLoopEval';

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

const NEEDS_A_LOOK: ReadonlySet<string> = new Set(['loop-07', 'loop-08', 'loop-13']);

const OUT_OF_REACH: Readonly<Record<string, string>> = {
  'cal-02': 'meeting.start is not a voice command',
  'cal-03': 'meeting.stop is not a voice command',
  'gen-session.openBeside-it': 'the session on screen cannot open beside itself',
  'ntf-03': 'the notification title is in English, the words are in Italian',
  'para-exploreFile.openInTerminalApp-en': 'the terminal app opens folders, not a file',
  'para-exploreFile.openInTerminalApp-it': 'the terminal app opens folders, not a file',
  'para-record.adapted-en': 'an issue has no reopen action',
  'para-record.adapted-it': 'an issue has no resolve action',
  'ses-10': 'two sessions are about webhooks',
  'set-01': 'models.setRole is not a voice command',
};

describe('the eval worlds', () => {
  it('let the expected plan of every case reach its outcome', async () => {
    const cases = readVoiceEval().cases.filter(
      (evalCase) =>
        evalCase.plan.length > 0 &&
        evalCase.expect !== 'nothing' &&
        evalCase.intake !== 'control lane' &&
        !NEEDS_A_LOOK.has(evalCase.id),
    );
    const rows = await runLoopEval({
      store,
      commands,
      cases,
      modelOf: ({ evalCase }) => oracleModelOf({ evalCase, commands }),
    });
    const failed = rows
      .filter((row) => !row.grade.isPass)
      .map((row) => ({
        id: row.evalCase.id,
        problems: [...row.grade.problems, ...row.observed.reasons],
      }));

    expect(failed.filter(({ id }) => OUT_OF_REACH[id] === undefined)).toEqual([]);
    expect(failed.map(({ id }) => id).sort()).toEqual(Object.keys(OUT_OF_REACH).sort());
  }, 600_000);
});
