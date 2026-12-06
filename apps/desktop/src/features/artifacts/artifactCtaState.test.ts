// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Agent, AgentId, AgentStatus, IsoDateTime, SessionId } from '@goodboy/types';
import { resolveArtifactCtaState } from './artifactCtaState';

const SESSION_ID = 'session-1' as SessionId;

type AgentParams = {
  readonly id: string;
  readonly status: AgentStatus;
  readonly outputSummary?: string;
  readonly lastFinishedAt?: IsoDateTime;
};

const agent = ({ id, status, outputSummary, lastFinishedAt }: AgentParams): Agent => ({
  id: id as AgentId,
  sessionId: SESSION_ID,
  ordinal: 0,
  name: id,
  status,
  ...(outputSummary !== undefined && { outputSummary }),
  ...(lastFinishedAt !== undefined && { lastFinishedAt }),
});

describe('resolveArtifactCtaState', () => {
  it('is blocked with nothing to report on', () => {
    expect(
      resolveArtifactCtaState({
        agents: [],
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'blocked', reason: 'no-evidence' });
  });

  it('is ready once every agent has stopped and the session is idle', () => {
    expect(
      resolveArtifactCtaState({
        agents: [agent({ id: 'a', status: 'completed' })],
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'ready' });
  });

  it('resolves to ready for a session whose only leftover is a stale pending agent', () => {
    const agents = [
      ...Array.from({ length: 25 }, (_, index) =>
        agent({ id: `completed-${index}`, status: 'completed' }),
      ),
      agent({
        id: 'stale',
        status: 'pending',
        lastFinishedAt: '2026-09-15T12:00:00Z' as IsoDateTime,
      }),
    ];

    expect(
      resolveArtifactCtaState({
        agents,
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'ready' });
  });

  it.each(['pending', 'skipped'] satisfies ReadonlyArray<AgentStatus>)(
    'does not count an unproductive %s agent as evidence',
    (status) => {
      expect(
        resolveArtifactCtaState({
          agents: [agent({ id: 'a', status, outputSummary: '   ' })],
          hasSourceActiveTurn: false,
          hasSessionActiveTurn: false,
          isSummarizerRunning: false,
        }),
      ).toEqual({ kind: 'blocked', reason: 'no-evidence' });
    },
  );

  it('accepts failed work as evidence', () => {
    expect(
      resolveArtifactCtaState({
        agents: [agent({ id: 'a', status: 'failed' })],
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'ready' });
  });

  it('accepts a pending agent with an output summary as evidence', () => {
    expect(
      resolveArtifactCtaState({
        agents: [agent({ id: 'a', status: 'pending', outputSummary: 'reviewed ledger-core' })],
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'ready' });
  });

  it('blocks a pending agent with a live turn even before it produces evidence', () => {
    expect(
      resolveArtifactCtaState({
        agents: [agent({ id: 'pending', status: 'pending' })],
        hasSourceActiveTurn: true,
        hasSessionActiveTurn: true,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'blocked', reason: 'run-active' });
  });

  it('is blocked while an agent is still running', () => {
    expect(
      resolveArtifactCtaState({
        agents: [agent({ id: 'a', status: 'running' })],
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'blocked', reason: 'run-active' });
  });

  it('is blocked while a turn or the summarizer runs', () => {
    const agents = [agent({ id: 'a', status: 'completed' })];
    expect(
      resolveArtifactCtaState({
        agents,
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: true,
        isSummarizerRunning: false,
      }),
    ).toEqual({ kind: 'blocked', reason: 'session-busy' });
    expect(
      resolveArtifactCtaState({
        agents,
        hasSourceActiveTurn: false,
        hasSessionActiveTurn: false,
        isSummarizerRunning: true,
      }),
    ).toEqual({ kind: 'blocked', reason: 'session-busy' });
  });
});
