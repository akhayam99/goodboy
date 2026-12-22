// @vitest-environment happy-dom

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
vi.mock('@goodboy/core/attention', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@goodboy/core/attention')>();
  return { ...actual, failureStandingOf: vi.fn(actual.failureStandingOf) };
});

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { failureStandingOf } from '@goodboy/core/attention';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';
import { cachedEndedRunIdsOf } from '../../slices/session-view/settle/cachedEndedRunIdsOf';
import { cachedSessionRunStatesOf } from './cachedSessionRunStatesOf';

const SESSION_A = brandId<SessionId>({ value: 'session-harborline-a' });
const SESSION_B = brandId<SessionId>({ value: 'session-northwind-b' });
const AT = brandId<IsoDateTime>({ value: '2026-10-13T11:52:00.000Z' });

const failed = anAgent({
  id: brandId<AgentId>({ value: 'agent-failed-a' }),
  sessionId: SESSION_A,
  status: 'failed',
  startedAt: AT,
});

const running = anAgent({
  id: brandId<AgentId>({ value: 'agent-running-b' }),
  sessionId: SESSION_B,
  status: 'running',
  startedAt: AT,
});

type RowsParams = {
  readonly session: SessionId;
  readonly agents: ReadonlyArray<Agent>;
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessionPhaseRuns: { [SESSION_A]: [failed], [SESSION_B]: [running] },
    agentTurnState: {},
  });
  vi.mocked(failureStandingOf).mockClear();
});

const runsOf = ({ session }: Pick<RowsParams, 'session'>) =>
  cachedSessionRunStatesOf({ state: useAppStore.getState(), sessionId: session });

const endedOf = ({ session }: Pick<RowsParams, 'session'>) =>
  cachedEndedRunIdsOf({ state: useAppStore.getState(), sessionId: session });

describe('the run states of a session are cached on what they read', () => {
  it('reads a failed agent as needing you until the session settles', () => {
    expect(runsOf({ session: SESSION_A }).map((entry) => entry.run)).toEqual(['needsYou']);
  });

  it('recomputes nothing when an unrelated part of the store changes', () => {
    const runs = runsOf({ session: SESSION_A });
    const ended = endedOf({ session: SESSION_A });
    vi.mocked(failureStandingOf).mockClear();

    useAppStore.setState({ currentWorkspaceId: null, sessionOpenQuestions: {} });

    expect(runsOf({ session: SESSION_A })).toBe(runs);
    expect(endedOf({ session: SESSION_A })).toBe(ended);
    expect(failureStandingOf).not.toHaveBeenCalled();
  });

  it('recomputes nothing when another session streams a reply', () => {
    const runs = runsOf({ session: SESSION_A });
    const ended = endedOf({ session: SESSION_A });
    vi.mocked(failureStandingOf).mockClear();

    for (let delta = 0; delta < 5; delta += 1) {
      useAppStore.setState((state) => ({
        agentTurnState: {
          ...state.agentTurnState,
          [running.id]: {
            kind: 'running',
            runId: brandId<ProviderRunId>({ value: `run-${delta}` }),
            startedAt: AT,
          },
        },
        transcripts: {
          ...state.transcripts,
          [running.id]: [
            ...(state.transcripts[running.id] ?? []),
            {
              kind: 'assistant_text',
              runId: brandId<ProviderRunId>({ value: `run-${delta}` }),
              delta: `part ${delta}`,
              at: AT,
            },
          ],
        },
      }));
    }

    expect(runsOf({ session: SESSION_A })).toBe(runs);
    expect(endedOf({ session: SESSION_A })).toBe(ended);
    expect(failureStandingOf).not.toHaveBeenCalled();
  });

  it('recomputes when the agents of that session change', () => {
    const runs = runsOf({ session: SESSION_A });

    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION_A]: [{ ...failed, status: 'completed' }],
        [SESSION_B]: [running],
      },
    });

    expect(runsOf({ session: SESSION_A })).not.toBe(runs);
    expect(runsOf({ session: SESSION_A }).map((entry) => entry.run)).toEqual(['over']);
  });

  it('recomputes when the turn of an agent of that session changes', () => {
    const runs = runsOf({ session: SESSION_B });

    useAppStore.setState({
      agentTurnState: {
        [running.id]: {
          kind: 'blocked',
          runId: brandId<ProviderRunId>({ value: 'run-blocked' }),
          blockedAt: AT,
        },
      },
    });

    expect(runsOf({ session: SESSION_B })).not.toBe(runs);
  });
});
