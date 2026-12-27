// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type AgentId, type ProjectId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { aMountView } from '../../../features/session/testing/aMountView';
import { aProjectMountOf } from '../../../features/session/testing/aProjectMountOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { runSpotOf } from './runSpotOf';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const session = aSession();
const view = aMountView({
  key: 'ledger-core',
  sessionId: session.id,
  projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
  projectName: 'ledger-core',
  branch: 'hl/replay-november',
});
const other = aMountView({
  key: 'notify-relay',
  sessionId: session.id,
  projectId: brandId<ProjectId>({ value: 'project-notify-relay' }),
  projectName: 'notify-relay',
  branch: 'hl/retry-window',
});

type PlaceParams = {
  readonly mountId?: typeof view.id;
  readonly views?: ReadonlyArray<typeof view>;
  readonly kind?: 'implementer' | 'resolver';
};

const spotOf = ({ mountId, views = [view, other], kind = 'implementer' }: PlaceParams) => {
  const agent = anAgent({ sessionId: session.id, kind, ...(mountId !== undefined && { mountId }) });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [agent] },
    sessionProjectMounts: {
      [session.id]: views.map((mount) => aProjectMountOf({ view: mount })),
    },
  });
  return runSpotOf({ state: useAppStore.getState(), sessionId: session.id, agentId: agent.id });
};

const placeOf = (params: PlaceParams): string | null => spotOf(params)?.place ?? null;

describe('runSpotOf', () => {
  it('names the folder and the branch the agent is pinned to', () => {
    expect(placeOf({ mountId: other.id })).toBe('In notify-relay, branch hl/retry-window');
  });

  it('gives the folder of that branch, and none for an agent that works in a copy', () => {
    const path = aProjectMountOf({ view: other }).worktreePath;
    expect(spotOf({ mountId: other.id })?.folder).toBe(path);
    expect(spotOf({ mountId: other.id, kind: 'resolver' })?.folder).toBeNull();
  });

  it('names the only branch when the agent has no pin', () => {
    expect(placeOf({ views: [view] })).toBe('In ledger-core, branch hl/replay-november');
  });

  it("says the session's own folder when no project is mounted", () => {
    expect(placeOf({ views: [] })).toBe("In the session's own folder");
  });

  it('says nothing when the branch of the agent is gone, or the agent is not known', () => {
    expect(placeOf({ mountId: other.id, views: [view] })).toBeNull();
    expect(
      runSpotOf({
        state: useAppStore.getState(),
        sessionId: session.id,
        agentId: brandId<AgentId>({ value: 'agent-gone' }),
      }),
    ).toBeNull();
  });
});
