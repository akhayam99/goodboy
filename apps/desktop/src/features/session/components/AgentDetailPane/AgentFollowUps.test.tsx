// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { Agent, AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import type { SpawnedChild } from '../../../../shared/utils/spawnedChildren';
import type { ReportErrorParams } from '../../../../store/slices/notifications/reportError';

const state = vi.hoisted(() => {
  const autoTreeViews: Record<string, ReadonlyArray<unknown>> = {};
  const sessionPhaseRuns: Record<string, ReadonlyArray<unknown>> = {};
  return {
    agentTurnState: {} as Record<string, unknown>,
    sessionPhaseRuns,
    agentWriterWait: {},
    autoTreeViews,
    openQuestions: [] as ReadonlyArray<OpenQuestion>,
    navigate: vi.fn(),
    reportError: vi.fn(async (_params: ReportErrorParams) => undefined),
    loadAgentTranscript: vi.fn(async () => undefined),
    providers: [],
    sessions: [],
    settings: {},
    providerLimits: {},
  };
});

vi.mock('../../../../store', async () => ({
  ...(await import('../../../../store/slices/navigation/place')),
  EMPTY_ARRAY: [],
  useAppStore: <T,>(selector: (value: typeof state) => T) => selector(state),
  useSessionOpenQuestions: () => state.openQuestions,
}));

vi.mock('../../../../store/slices/transcripts/selectors', () => ({
  useTranscript: () => [],
}));

import { AgentFollowUps } from './AgentFollowUps';
import type { FollowUpChild } from './followUpChildren';

const sessionId = 'session-1' as SessionId;
const sourceId = 'agent-1' as AgentId;

const makeChild = (over: Partial<Agent>): FollowUpChild => {
  const agent = {
    id: 'agent-2' as AgentId,
    sessionId,
    ordinal: 1,
    name: 'Plan the store split',
    status: 'running',
    kind: 'planner',
    parentAgentId: sourceId,
    ...over,
  } as Agent;
  return {
    kind: 'planner',
    child: { agent, index: 0, total: 1, status: agent.status, assignment: null } as SpawnedChild,
  };
};

type RenderParams = {
  readonly followUps?: ReadonlyArray<FollowUpChild>;
};

const renderFollowUps = ({ followUps = [] }: RenderParams = {}) =>
  render(<AgentFollowUps sessionId={sessionId} followUps={followUps} />);

afterEach(cleanup);

beforeEach(() => {
  state.agentTurnState = {};
  state.autoTreeViews = {};
  state.openQuestions = [];
  state.navigate.mockClear();
});

describe('AgentFollowUps', () => {
  it('offers no role to continue with, so a finished agent with no follow-up shows nothing', () => {
    const { container } = renderFollowUps();

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole('button', { name: /^Continue with/ })).toBeNull();
  });

  it('shows the live status of an agent that picked up this work', () => {
    renderFollowUps({ followUps: [makeChild({})] });

    expect(screen.getByText('Plan the store split')).toBeDefined();
  });

  it('reads a spawned child that finished as done', () => {
    renderFollowUps({ followUps: [makeChild({ status: 'completed' })] });

    expect(screen.getByText('done')).toBeDefined();
  });

  it('reads a spawned child that was stopped as stopped, not ready', () => {
    renderFollowUps({ followUps: [makeChild({ status: 'stopped' })] });

    expect(screen.getByText('stopped')).toBeDefined();
    expect(screen.queryByText('ready')).toBeNull();
  });

  it('flags a spawned child that is waiting on an answer', () => {
    state.openQuestions = [
      {
        id: 'oq-1',
        sessionId,
        text: 'which module first?',
        status: 'open',
        createdByAgentId: 'agent-2' as AgentId,
      } as OpenQuestion,
    ];

    renderFollowUps({ followUps: [makeChild({})] });

    expect(screen.getByText('question')).toBeDefined();
  });

  it('opens the spawned child from its row', async () => {
    renderFollowUps({ followUps: [makeChild({})] });

    screen.getByRole('button', { name: 'Open agent' }).click();
    await vi.waitFor(() => expect(state.navigate).toHaveBeenCalledTimes(1));

    expect(state.navigate).toHaveBeenCalledWith({
      to: { at: 'agent', sessionId: sessionId, agentId: 'agent-2' },
    });
  });
});
