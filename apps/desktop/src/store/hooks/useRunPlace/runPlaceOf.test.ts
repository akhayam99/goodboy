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
import { runPlaceOf } from './runPlaceOf';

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
};

const placeOf = ({ mountId, views = [view, other] }: PlaceParams): string | null => {
  const agent = anAgent({ sessionId: session.id, ...(mountId !== undefined && { mountId }) });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [agent] },
    sessionProjectMounts: {
      [session.id]: views.map((mount) => aProjectMountOf({ view: mount })),
    },
  });
  return runPlaceOf({ state: useAppStore.getState(), sessionId: session.id, agentId: agent.id });
};

describe('runPlaceOf', () => {
  it('names the folder and the branch the agent is pinned to', () => {
    expect(placeOf({ mountId: other.id })).toBe('In notify-relay, branch hl/retry-window');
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
      runPlaceOf({
        state: useAppStore.getState(),
        sessionId: session.id,
        agentId: brandId<AgentId>({ value: 'agent-gone' }),
      }),
    ).toBeNull();
  });
});
