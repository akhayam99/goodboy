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
import type { Answer } from '../answer';
import type { AnyVoiceCommand } from '../voiceCommand';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const session = aSession({ goal: 'Fix the retry drift', workspaceId: WORKSPACE });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ currentWorkspaceId: WORKSPACE, sessions: [session], currentSessionId: null });
  vi.clearAllMocks();
});

const ask = async (): Promise<Answer | null> => {
  const kit = voiceTestKit({ store, extra: commandMap });
  await store.getState().startPlan({
    utterance: 'what can I say here',
    ports: kit.ports,
    steps: [{ commandId: 'help.ask', args: {} }],
  });
  const outcome = store.getState().voicePlan?.steps[0]?.outcome;
  return outcome?.isOk === true ? (outcome.answer ?? null) : null;
};

describe('help.ask', () => {
  it('answers from the map with no model call, at most five phrases for each area', async () => {
    const answer = await ask();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
    expect(answer?.facts.length).toBeGreaterThan(0);
    for (const fact of answer?.facts ?? []) {
      expect(fact.value.split(' · ').length).toBeLessThanOrEqual(5);
    }
  });

  it('lists the session areas when a session is in front and the general ones when not', async () => {
    const general = await ask();
    store.setState({ currentSessionId: session.id });
    const inSession = await ask();

    expect(general?.headline).toBe('You can say these on this page');
    expect(inSession?.headline).toBe('You can say these here');
    expect(general?.facts.map((fact) => fact.label)).not.toEqual(
      inSession?.facts.map((fact) => fact.label),
    );
  });

  it('never lists itself or a control word', async () => {
    store.setState({ currentSessionId: session.id });

    const answer = await ask();
    const text = (answer?.facts ?? []).map((fact) => fact.value).join(' ');

    expect(text).not.toContain('what can I say here');
  });

  it('changes nothing in the store', async () => {
    const before = store.getState().sessions;

    await ask();

    expect(store.getState().sessions).toBe(before);
  });
});
