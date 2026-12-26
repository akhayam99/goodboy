// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolveBatch } from '@goodboy/types';
import { agentIdOf } from '../../../__tests__/helpers/brandedIds';
import {
  BULK_LAUNCH_THREAD_IDS,
  seedBulkScene,
} from '../../../app/components/MockScene/scenes/bulkSeed';
import { SESSION } from '../../../app/components/MockScene/scenes/resolveSeed';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { ActionEnv, ActionOrigin } from '../types';
import { startCommentFix } from './startCommentFix';

type StoreState = ReturnType<StoryStore['getState']>;

const BATCH: ResolveBatch = {
  id: 'batch-one',
  sessionId: SESSION.id,
  threadIds: [],
  launchChoice: {
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    effort: null,
    commitStyle: null,
    hint: null,
  },
  createdAt: 1,
};

const [THREAD_ID = ''] = BULK_LAUNCH_THREAD_IDS;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedBulkScene({ stage: 'launch' });
});

type EnvParams = {
  readonly origin: ActionOrigin;
};

const envOf = ({ origin }: EnvParams) => {
  const showToast = vi.fn<ActionEnv['showToast']>();
  const env: ActionEnv = {
    getState: useAppStore.getState,
    showToast,
    copyText: async () => undefined,
    origin,
    anchorKey: null,
    viewing: null,
  };
  return { env, showToast };
};

const stubLaunch = () => {
  const spawnAgent = vi.fn<StoreState['spawnAgent']>(async () => agentIdOf({ value: 'agent-one' }));
  const navigate = vi.fn<StoreState['navigate']>();
  const openDrawer = vi.fn<StoreState['openDrawer']>();
  useAppStore.setState({
    spawnAgent,
    navigate,
    openDrawer,
    createResolveBatch: vi.fn<StoreState['createResolveBatch']>(async () => BATCH),
    setAgentConfig: vi.fn<StoreState['setAgentConfig']>(async () => undefined),
  });
  return { spawnAgent, navigate, openDrawer };
};

const FACTS = { sessionId: SESSION.id, threadId: THREAD_ID };

describe('Fix on one comment', () => {
  it('starts the agent and leaves the page and the drawers as they are', async () => {
    const { spawnAgent, navigate, openDrawer } = stubLaunch();
    const { env, showToast } = envOf({ origin: 'button' });

    await startCommentFix({ facts: FACTS, env });

    expect(spawnAgent).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    expect(openDrawer).not.toHaveBeenCalled();
    expect(useAppStore.getState().reviewLaunchRequests[SESSION.id] ?? null).toBeNull();
    expect(showToast).not.toHaveBeenCalled();
  });

  it('says that it started when it was asked from a place that shows no comment', async () => {
    stubLaunch();
    const { env, showToast } = envOf({ origin: 'palette' });

    await startCommentFix({ facts: FACTS, env });

    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Fix run started' }));
  });

  it('says nothing started when the agent could not start', async () => {
    const { spawnAgent } = stubLaunch();
    spawnAgent.mockRejectedValue(new Error('No agent is connected'));
    const { env, showToast } = envOf({ origin: 'palette' });

    await expect(startCommentFix({ facts: FACTS, env })).rejects.toThrow('No agent is connected');
    expect(showToast).not.toHaveBeenCalled();
  });
});
