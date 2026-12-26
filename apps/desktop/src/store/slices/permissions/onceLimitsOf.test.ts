// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ProviderName, type ProviderRunId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { onceLimitsOf } from './onceLimitsOf';

const RUN = brandId<ProviderRunId>({ value: 'run-1' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const limitsFor = ({ provider }: { readonly provider: ProviderName }) => {
  const session = aSession({ permissionMode: 'plan' });
  const agent = anAgent({ sessionId: session.id });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [agent] },
    runRouting: {
      [agent.id]: { [RUN]: { provider, model: 'mock-model', effort: null, route: null } },
    },
  });
  return onceLimitsOf({
    state: useAppStore.getState(),
    sessionId: session.id,
    agentId: agent.id,
    runId: RUN,
  });
};

describe('onceLimitsOf', () => {
  it('reads the mode of the session and the agent that asked in that run', () => {
    expect(limitsFor({ provider: 'anthropic' })).toEqual({ isReadOnly: true, isNameOnly: false });
    expect(limitsFor({ provider: 'acp' })).toEqual({ isReadOnly: true, isNameOnly: true });
  });
});
