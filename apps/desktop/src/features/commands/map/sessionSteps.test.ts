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
import { brandId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionOrderFromStore } from '../../../store/slices/session-view/sessionOrderFromStore';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const first = aSession({ goal: 'Retry webhooks', workspaceId: WORKSPACE });
const second = aSession({ goal: 'Check webhook signatures', workspaceId: WORKSPACE });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ currentWorkspaceId: WORKSPACE, sessions: [first, second] });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const orderNow = () => sessionOrderFromStore({ state: store.getState(), workspaceId: WORKSPACE });

describe('session.next and session.prev', () => {
  it('opens the session after the one on screen, in the sidebar order', async () => {
    expect(orderNow()).toHaveLength(2);
    const [head, tail] = orderNow();
    store.setState({ currentSessionId: head ?? null });

    const step = await runStep({
      step: { commandId: 'session.next', args: { session: head ?? '' } },
    });

    expect(step?.status).toBe('done');
    expect(store.getState().currentSessionId).toBe(tail);
  });

  it('opens the session before the one on screen', async () => {
    const [head, tail] = orderNow();
    store.setState({ currentSessionId: tail ?? null });

    await runStep({ step: { commandId: 'session.prev', args: { session: tail ?? '' } } });

    expect(store.getState().currentSessionId).toBe(head);
  });

  it('says there is no next session at the end of the list', async () => {
    const [, tail] = orderNow();
    store.setState({ currentSessionId: tail ?? null });

    const step = await runStep({
      step: { commandId: 'session.next', args: { session: tail ?? '' } },
    });

    expect(step?.status).toBe('failed');
    expect(store.getState().currentSessionId).toBe(tail);
  });
});
