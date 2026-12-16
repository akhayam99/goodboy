vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS } from '../../../store/storyHarness';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { voiceShortlistOf } from '../../../features/voice/voiceShortlistOf';
import { readVoiceEval } from './readVoiceEval';

const EVAL = readVoiceEval();
const MIN_RECALL = 0.9;

let commands: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP.filter(
    (command) => command.control === undefined,
  );
}, STORE_IMPORT_TIMEOUT_MS);

describe('the nearest commands the model sees first', () => {
  it('hold the expected commands of nine planned cases in ten', () => {
    const ids = new Set(commands.map((command) => command.id));
    const planned = EVAL.cases.filter(
      (evalCase) =>
        evalCase.intake !== 'control lane' &&
        evalCase.plan.length > 0 &&
        evalCase.plan.every((step) => ids.has(step.cmd)),
    );
    const missed = planned.flatMap((evalCase) => {
      const kept = new Set(
        voiceShortlistOf({ commands, text: evalCase.said, area: null }).map(
          (command) => command.id,
        ),
      );
      const lost = evalCase.plan.filter((step) => !kept.has(step.cmd)).map((step) => step.cmd);
      return lost.length === 0 ? [] : [`${evalCase.id} "${evalCase.said}": ${lost.join(', ')}`];
    });
    if (process.env['SHORTLIST_REPORT'] === '1') {
      process.stdout.write(`${missed.join('\n')}\nmissed ${missed.length} of ${planned.length}\n`);
    }

    expect(1 - missed.length / planned.length).toBeGreaterThanOrEqual(MIN_RECALL);
  });
});
