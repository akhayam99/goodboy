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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { riskOf } from '../riskOf';
import type { StepOutcome } from '../stepOutcome';
import type { AnyVoiceCommand } from '../voiceCommand';

const session = aSession({ goal: 'Retry webhooks without double credit' });

type ProbeParams = {
  readonly command: AnyVoiceCommand;
  readonly run: () => Promise<StepOutcome>;
};

const probeOf = ({ command, run }: ProbeParams): AnyVoiceCommand => ({
  id: command.id,
  area: command.area,
  page: command.page,
  args: {},
  effect: command.effect,
  risk: command.risk,
  undo: command.undo,
  source: command.source,
  phrases: command.phrases,
  ...(command.verb === undefined ? {} : { verb: command.verb }),
  pre: () => null,
  describe: () => `Probe ${command.id}`,
  run,
});

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [session], currentSessionId: session.id });
});

describe('every confirm command of the map', () => {
  it('runs nothing before the yes and runs once after it, command by command', async () => {
    const confirmCommands = commandMap.filter(
      (command) => command.control === undefined && riskOf({ command }) === 'confirm',
    );
    const leaks: Array<string> = [];
    for (const command of confirmCommands) {
      const run = vi.fn(async (): Promise<StepOutcome> => ({ isOk: true, touched: [] }));
      const probe = probeOf({ command, run });
      const kit = voiceTestKit({ store, extra: [probe] });
      await store.getState().startPlan({
        utterance: command.id,
        ports: kit.ports,
        steps: [{ commandId: command.id, args: {} }],
      });
      const waiting = store.getState().voicePlan?.steps[0];
      if (waiting?.pending?.kind !== 'confirm' || run.mock.calls.length > 0) {
        leaks.push(`${command.id}: ran or did not ask before the yes`);
        continue;
      }
      await store
        .getState()
        .confirmStep({ planId: store.getState().voicePlan?.id ?? '', stepIndex: 0 });
      if (run.mock.calls.length !== 1) {
        leaks.push(`${command.id}: ran ${run.mock.calls.length} times after the yes`);
      }
    }

    expect(confirmCommands.length).toBeGreaterThan(50);
    expect(leaks).toEqual([]);
  });
});

describe('the commands that never ask after a read of outside text', () => {
  it('are the theme, the glass look and the zoom, each with a way back', () => {
    const free = commandMap.filter((command) => command.canRunAfterOutsideText !== undefined);

    expect(free.map((command) => command.id).sort()).toEqual([
      'theme.set',
      'window.translucent',
      'zoom.in',
      'zoom.out',
      'zoom.reset',
      'zoom.set',
    ]);
    expect(free.every((command) => riskOf({ command }) === 'reversible')).toBe(true);
    expect(free.every((command) => typeof command.undo === 'object')).toBe(true);
  });
});
