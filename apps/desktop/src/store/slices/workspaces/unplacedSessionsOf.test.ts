// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { SessionBranchMark } from '@goodboy/db';
import { brandId, type Agent, type ProviderRunId } from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import { unplacedSessionsOf } from './unplacedSessionsOf';

const session = aSession();

type LaneParams = {
  readonly agents?: ReadonlyArray<Agent>;
  readonly mark?: Partial<SessionBranchMark> | null;
  readonly isMarkRead?: boolean;
};

const laneOf = ({ agents = [], mark = null, isMarkRead = true }: LaneParams) =>
  unplacedSessionsOf({
    sessions: [session],
    agentsBySession: new Map([[session.id, agents]]),
    openQuestions: {},
    branchMarks: !isMarkRead
      ? null
      : mark === null
        ? []
        : [
            {
              sessionId: session.id,
              requestCount: 0,
              openRequestCount: 0,
              hasFolder: false,
              ...mark,
            },
          ],
  }).get(session.id) ?? 'placed';

const finished = anAgent({ sessionId: session.id, kind: 'implementer', status: 'completed' });
const answered = anAgent({ sessionId: session.id, kind: 'scout', status: 'completed' });
const leftRunning = anAgent({
  sessionId: session.id,
  status: 'running',
  runId: brandId<ProviderRunId>({ value: 'run-gone' }),
});

describe('unplacedSessionsOf', () => {
  it('knows the place of a session with nothing left to read', () => {
    expect(laneOf({})).toBe('placed');
    expect(laneOf({ mark: {} })).toBe('placed');
    expect(laneOf({ mark: {}, agents: [finished] })).toBe('placed');
  });

  it('waits for the saved request, near where it will land', () => {
    expect(laneOf({ mark: { requestCount: 2, openRequestCount: 1 } })).toBe('review');
    expect(laneOf({ mark: { requestCount: 1 } })).toBe('done');
  });

  it('waits for an agent that another run of the app left running', () => {
    expect(laneOf({ mark: {}, agents: [leftRunning] })).toBe('building');
  });

  it('waits where the branch decides if finished work is done', () => {
    expect(laneOf({ mark: {}, agents: [answered] })).toBe('building');
    expect(laneOf({ mark: { hasFolder: true }, agents: [finished] })).toBe('done');
  });

  it('claims no place when the requests could not be read', () => {
    expect(laneOf({ isMarkRead: false })).toBe('building');
  });
});
