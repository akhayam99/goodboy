import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../storyHarness';
import { artifactRunRestartSummary } from './artifactScoutRun';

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
vi.mock('../../../features/workflows/workflows', async () =>
  (await import('../../storyHarness')).workflowsModuleMock(),
);

const SESSION_ID = brandId<SessionId>({ value: 'session-ledger' });
const CONTAINER_ID = brandId<AgentId>({ value: 'agent-wireframe' });

const container = buildStoryAgent({
  id: CONTAINER_ID,
  sessionId: SESSION_ID,
  kind: 'wireframe',
  status: 'running',
});
const scout = buildStoryAgent({
  id: brandId<AgentId>({ value: 'agent-scout' }),
  sessionId: SESSION_ID,
  parentAgentId: CONTAINER_ID,
  kind: 'scout',
  status: 'running',
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.invokeAgentUpdateStatus.mockReset().mockResolvedValue(undefined);
});

describe('a wireframe or a report left half done by a restart', () => {
  it('is closed when its session opens, with the scouts it was waiting for', async () => {
    store.setState({ sessionPhaseRuns: { [SESSION_ID]: [container, scout] } });

    await store.getState().recoverArtifactScouts({ sessionId: SESSION_ID });

    expect(storySpies.invokeAgentUpdateStatus).toHaveBeenCalledWith(
      scout.id,
      expect.objectContaining({ status: 'skipped' }),
    );
    expect(storySpies.invokeAgentUpdateStatus).toHaveBeenLastCalledWith(
      CONTAINER_ID,
      expect.objectContaining({
        status: 'failed',
        outputSummary: artifactRunRestartSummary({ kind: 'wireframe' }),
      }),
    );
  });

  it('leaves a session alone when its wireframe was finished', async () => {
    store.setState({
      sessionPhaseRuns: { [SESSION_ID]: [{ ...container, status: 'completed' }, scout] },
    });

    await store.getState().recoverArtifactScouts({ sessionId: SESSION_ID });

    expect(storySpies.invokeAgentUpdateStatus).not.toHaveBeenCalled();
  });
});
