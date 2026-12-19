import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type ProviderRunId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../storyHarness';
import { materializeRequestsOf } from './materializeRequestsOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).dbLibModuleMock(),
);

type DbState = { delegation: unknown };

const dbState = vi.hoisted((): DbState => ({ delegation: null }));

vi.mock('@goodboy/db', async () =>
  (await import('../../../storyHarness')).dbModuleMock({
    getLatestAutoDelegationOfChild: vi.fn(async () => dbState.delegation),
  }),
);

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const AGENT = brandId<AgentId>({ value: 'agent-child' });
const RUN = brandId<ProviderRunId>({ value: 'run-1' });
const TEXT = '<<materialize: payments-api | cap the retries>>';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  dbState.delegation = null;
});

const requestsOf = () =>
  materializeRequestsOf({
    get: store.getState,
    sessionId: SESSION,
    agentId: AGENT,
    runId: RUN,
    assistantText: TEXT,
  });

describe('materializeRequestsOf', () => {
  it('keeps the request of an agent the Lead did not start', async () => {
    const requests = await requestsOf();

    expect(requests).toHaveLength(1);
  });

  it('drops the request of a Lead child and says why in its turn', async () => {
    dbState.delegation = { id: 'delegation-1' };
    const appendTurnEvent = vi.fn();
    store.setState({ appendTurnEvent });

    const requests = await requestsOf();

    expect(requests).toEqual([]);
    expect(appendTurnEvent).toHaveBeenCalledWith(
      AGENT,
      SESSION,
      expect.objectContaining({ message: expect.stringContaining("can't add projects") }),
    );
  });
});
