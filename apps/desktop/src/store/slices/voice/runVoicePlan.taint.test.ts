vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import type { PlanInputStep } from '../../../features/commands/plan';
import { THEME_SET } from '../../../features/commands/map/themeSet';
import { runVoicePlan } from './runVoicePlan';
import { seedPlan } from './seedPlan';

type RunParams = {
  readonly isTainted: boolean;
  readonly step?: PlanInputStep;
};

const MARK: PlanInputStep = {
  commandId: 'test.mark',
  args: { sessionId: { spoken: 'the webhook one' } },
};

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let fx: ReturnType<typeof northwindFixture>;

const runMark = async ({ isTainted, step = MARK }: RunParams): Promise<void> => {
  const set = store.setState;
  const get = store.getState;
  seedPlan({
    set,
    planId: 'taint-plan',
    utterance: 'mark the webhook one',
    language: 'en',
    source: 'typed',
    steps: [step],
    screen: kit.ports.readScreen(),
  });
  await runVoicePlan({
    set,
    get,
    planId: 'taint-plan',
    fromIndex: 0,
    run: {
      ports: kit.ports,
      isCurrent: () => true,
      isTainted: () => isTainted,
      focus: [],
      workspaceId: null,
    },
  });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
  kit = voiceTestKit({ store, names: { 'the webhook one': fx.s2.id } });
});

describe('a plan after an untrusted read', () => {
  it('runs a safe step at once when nothing untrusted was read', async () => {
    await runMark({ isTainted: false });

    expect(kit.log).toEqual([`mark:${fx.s2.id}`]);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('asks for a yes before the same step when an untrusted read came first', async () => {
    await runMark({ isTainted: true });

    expect(kit.log).toEqual([]);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('needs');
    expect(store.getState().voiceConfirmWait).not.toBeNull();
  });

  it('changes the theme at once after the same read, and undo still puts it back', async () => {
    kit = voiceTestKit({ store, extra: [THEME_SET] });

    await runMark({ isTainted: true, step: { commandId: 'theme.set', args: { theme: 'light' } } });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(store.getState().voicePlan?.steps[0]?.inverse?.commandId).toBe('theme.set');
    expect(store.getState().voiceConfirmWait).toBeNull();
  });
});
