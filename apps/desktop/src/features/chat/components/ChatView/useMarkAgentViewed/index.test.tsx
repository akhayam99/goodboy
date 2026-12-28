// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../workflows/workflows', async () =>
  (await import('../../../../../store/storyHarness')).workflowsModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type SessionId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { useViewedOnReturn } from '../../../../../app/hooks/useViewedOnReturn';
import { useMarkAgentViewed } from '.';

const SESSION = brandId<SessionId>({ value: 'session-retries' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const CHILD = brandId<AgentId>({ value: 'agent-child' });
const OTHER = brandId<AgentId>({ value: 'agent-other' });
const FINISHED = brandId<IsoDateTime>({ value: '2026-10-04T09:00:00.000Z' });

const FINISHED_AGAIN = brandId<IsoDateTime>({ value: '2026-10-04T10:00:00.000Z' });

type AgentsParams = {
  readonly agents: ReadonlyArray<Agent>;
};

type AgentParams = Pick<Agent, 'id' | 'ordinal'> & Partial<Agent>;

const agentOf = (params: AgentParams): Agent => ({
  sessionId: SESSION,
  name: 'Cover the retried delivery',
  kind: 'tester',
  status: 'completed',
  ...params,
});

const AGENTS: ReadonlyArray<Agent> = [
  agentOf({ id: LEAD, ordinal: 1, kind: 'lead', status: 'running' }),
  agentOf({ id: CHILD, ordinal: 2, parentAgentId: LEAD, lastFinishedAt: FINISHED }),
  agentOf({ id: OTHER, ordinal: 3, lastFinishedAt: FINISHED }),
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ sessionPhaseRuns: { [SESSION]: AGENTS } });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type ViewParams = {
  readonly isActive: boolean;
};

const view = ({ isActive }: ViewParams): void => {
  renderHook(() =>
    useMarkAgentViewed({ sessionId: SESSION, agentId: LEAD, agents: AGENTS, isActive }),
  );
};

const viewedIds = (): ReadonlyArray<AgentId> =>
  (useAppStore.getState().sessionPhaseRuns[SESSION] ?? [])
    .filter((agent) => agent.lastViewedAt != null)
    .map((agent) => agent.id);

describe('useMarkAgentViewed', () => {
  it('marks a child that finished while its parent is on screen as seen', () => {
    view({ isActive: true });

    expect(viewedIds()).toContain(CHILD);
    expect(viewedIds()).not.toContain(OTHER);
  });

  it('leaves a child you mark unread alone until something finishes again', () => {
    const { rerender } = renderHook(
      ({ agents }: AgentsParams) =>
        useMarkAgentViewed({ sessionId: SESSION, agentId: LEAD, agents, isActive: true }),
      { initialProps: { agents: AGENTS } },
    );
    expect(viewedIds()).toContain(CHILD);

    const unread = AGENTS.map((agent) => ({ ...agent }));
    act(() => useAppStore.setState({ sessionPhaseRuns: { [SESSION]: unread } }));
    rerender({ agents: unread });
    expect(viewedIds()).toEqual([]);

    const again = unread.map((agent) =>
      agent.id === CHILD ? { ...agent, lastFinishedAt: FINISHED_AGAIN } : agent,
    );
    act(() => useAppStore.setState({ sessionPhaseRuns: { [SESSION]: again } }));
    rerender({ agents: again });
    expect(viewedIds()).toContain(CHILD);
  });

  it('leaves a child that finishes behind another window unread until you come back', () => {
    stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 1, lastInsertId: 0 } });
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    useAppStore.setState({ currentSessionId: SESSION, selectedAgentId: { [SESSION]: LEAD } });
    renderHook(() => useViewedOnReturn());
    view({ isActive: true });
    expect(viewedIds()).toEqual([]);

    hasFocus.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    expect(viewedIds()).toContain(CHILD);
  });

  it('leaves the reply unread while the conversation is not on screen', () => {
    view({ isActive: false });

    expect(viewedIds()).toEqual([]);
  });
});
