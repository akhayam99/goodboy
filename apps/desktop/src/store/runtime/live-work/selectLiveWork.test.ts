// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Agent, IsoDateTime, ProviderRunId, Session, TurnState } from '@goodboy/types';
import { aSession, anAgent, TEST_NOW } from '@goodboy/types/testing';
import {
  aView,
  FIXTURE_ROOT,
  FIXTURE_SESSION,
} from '../../../features/auto/testing/autoViewFixtures';
import type { AutoTreeView } from '../../slices/auto-view/state';
import { liveWorkOfSession, selectLiveWork, type LiveWorkState } from './selectLiveWork';

const RUN = 'provider-run-1' as ProviderRunId;
const AT: IsoDateTime = TEST_NOW;

const running: TurnState = { kind: 'running', runId: RUN, startedAt: AT };
const starting: TurnState = { kind: 'starting', startedAt: AT };
const blocked: TurnState = { kind: 'blocked', runId: RUN, blockedAt: AT };
const idle: TurnState = { kind: 'idle', lastActivityAt: AT };

type Params = {
  readonly sessions?: ReadonlyArray<Session>;
  readonly agents?: ReadonlyArray<Agent>;
  readonly turns?: Readonly<Record<string, TurnState>>;
  readonly views?: ReadonlyArray<AutoTreeView>;
};

const stateOf = ({ sessions = [], agents = [], turns = {}, views = [] }: Params): LiveWorkState => {
  const byAgents: Record<string, Agent[]> = {};
  for (const agent of agents) {
    byAgents[agent.sessionId] = [...(byAgents[agent.sessionId] ?? []), agent];
  }
  return {
    sessions,
    sessionPhaseRuns: byAgents,
    agentTurnState: turns,
    autoTreeViews: { [FIXTURE_SESSION]: views },
  };
};

describe('selectLiveWork', () => {
  it('reports nothing for an idle workspace', () => {
    const session = aSession();
    const agent = anAgent({ sessionId: session.id });
    const live = selectLiveWork({
      state: stateOf({ sessions: [session], agents: [agent], turns: { [agent.id]: idle } }),
    });
    expect(live).toEqual({
      runningAgentIds: [],
      blockedAgentIds: [],
      liveSessionIds: [],
    });
  });

  it('splits starting and running turns from blocked ones', () => {
    const session = aSession();
    const a = anAgent({ sessionId: session.id });
    const b = anAgent({ sessionId: session.id });
    const c = anAgent({ sessionId: session.id });
    const live = selectLiveWork({
      state: stateOf({
        sessions: [session],
        agents: [a, b, c],
        turns: { [a.id]: starting, [b.id]: running, [c.id]: blocked },
      }),
    });
    expect(live.runningAgentIds).toEqual([a.id, b.id]);
    expect(live.blockedAgentIds).toEqual([c.id]);
    expect(live.liveSessionIds).toEqual([session.id]);
  });

  it('keeps a session live when its only agent waits on an approval', () => {
    const session = aSession();
    const agent = anAgent({ sessionId: session.id });
    const state = stateOf({ sessions: [session], agents: [agent], turns: { [agent.id]: blocked } });
    expect(liveWorkOfSession({ state, session })).toEqual({
      isRunning: false,
      isBlocked: true,
      runningCount: 0,
    });
    expect(selectLiveWork({ state }).liveSessionIds).toEqual([session.id]);
  });

  it('trusts the persisted running status when no turn state exists yet', () => {
    const session = aSession();
    const agent = anAgent({ sessionId: session.id, status: 'running' });
    const state = stateOf({ sessions: [session], agents: [agent] });
    expect(liveWorkOfSession({ state, session }).isRunning).toBe(true);
  });

  describe('a Lead that waits for its agents', () => {
    const session = aSession({ id: FIXTURE_SESSION });
    const root = anAgent({ id: FIXTURE_ROOT, sessionId: FIXTURE_SESSION });
    const leadState = ({ phase, turn }: { phase: 'waiting' | 'done'; turn: TurnState }) =>
      stateOf({
        sessions: [session],
        agents: [root],
        turns: { [root.id]: turn },
        views: [aView({ phase })],
      });

    it('counts as running while the tree waits and no turn is live', () => {
      const state = leadState({ phase: 'waiting', turn: idle });
      expect(liveWorkOfSession({ state, session }).isRunning).toBe(true);
      expect(selectLiveWork({ state }).liveSessionIds).toEqual([session.id]);
    });

    it('does not count once the tree is done', () => {
      const state = leadState({ phase: 'done', turn: idle });
      expect(liveWorkOfSession({ state, session }).isRunning).toBe(false);
      expect(selectLiveWork({ state }).liveSessionIds).toEqual([]);
    });
  });
});
