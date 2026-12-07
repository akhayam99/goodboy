// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Agent, IsoDateTime, OpenQuestion, Step } from '@goodboy/types';
import {
  isRowNeedingYou,
  resolveAgentRowState,
  type RowState,
  type RowStateReason,
} from './rowState';
import {
  rowStateNode,
  rowStateSentence,
  rowStateShortSentence,
  rowStateTone,
} from './rowStateCopy';

const agentOf = (overrides: Partial<Agent> = {}): Agent =>
  ({
    id: 'agent-1',
    name: 'Implement',
    status: 'pending',
    ...overrides,
  }) as unknown as Agent;

const iso = (value: string): IsoDateTime => JSON.parse(JSON.stringify(value));

const QUESTION = { id: 'q-1', createdAt: '2026-09-24T10:00:00Z' } as unknown as OpenQuestion;

const STEP = { id: 'step-5', name: 'Review' } as unknown as Step;

type AgentCase = {
  readonly agent?: Partial<Agent>;
  readonly isAsking?: boolean;
};

const agentState = ({ agent = {}, isAsking = false }: AgentCase): RowState =>
  resolveAgentRowState({
    agent: agentOf(agent),
    isAsking,
    question: isAsking ? QUESTION : null,
  });

type Reading = {
  readonly node: string;
  readonly sentence: string | null;
  readonly tone: string;
  readonly ask: string | null;
};

const read = (state: RowState): Reading => ({
  node: rowStateNode({ state }).state,
  sentence: rowStateSentence({ state }),
  tone: rowStateTone({ state }),
  ask: state.ask?.kind ?? null,
});

describe('resolveAgentRowState', () => {
  it.each<[string, AgentCase, Reading]>([
    [
      'A1 queued',
      { agent: { stepId: STEP.id } },
      { node: 'queued', sentence: null, tone: 'neutral', ask: null },
    ],
    [
      'A1b opened by hand, no turn yet',
      {},
      { node: 'queued', sentence: 'Write to start', tone: 'neutral', ask: null },
    ],
    [
      'A1c resolver waiting in the resolve queue',
      { agent: { kind: 'resolver' } },
      { node: 'queued', sentence: null, tone: 'neutral', ask: null },
    ],
    [
      'A1d fan-out child',
      { agent: { parentAgentId: 'agent-0' as Agent['id'] } },
      { node: 'queued', sentence: null, tone: 'neutral', ask: null },
    ],
    [
      'A5 running',
      { agent: { status: 'running' } },
      { node: 'running', sentence: null, tone: 'neutral', ask: null },
    ],
    [
      'A6 open question',
      { agent: { status: 'running' }, isAsking: true },
      { node: 'question', sentence: 'Needs your answer', tone: 'warning', ask: 'answer' },
    ],
    [
      'A7 failed',
      { agent: { status: 'failed' } },
      { node: 'failed', sentence: 'Failed', tone: 'danger', ask: null },
    ],
    [
      'A10 done',
      { agent: { status: 'completed' } },
      { node: 'done', sentence: null, tone: 'neutral', ask: null },
    ],
    [
      'A12 closed by you',
      { agent: { status: 'failed', doneAt: iso('2026-09-24T11:00:00Z') } },
      { node: 'closed', sentence: 'Closed by you', tone: 'neutral', ask: null },
    ],
    [
      'A13 skipped',
      { agent: { status: 'skipped' } },
      { node: 'skipped', sentence: 'Skipped', tone: 'neutral', ask: null },
    ],
    [
      'A14 blocked, alive but stuck',
      { agent: { status: 'blocked' } },
      {
        node: 'approval',
        sentence: 'Tell it what to do next',
        tone: 'warning',
        ask: null,
      },
    ],
  ])('%s', (_name, input, expected) => {
    expect(read(agentState(input))).toEqual(expected);
  });

  it('puts failed above an open question on the same agent', () => {
    expect(agentState({ agent: { status: 'failed' }, isAsking: true }).phase).toBe('failed');
  });

  it('shows the open question of a blocked agent before the blocked reason', () => {
    expect(agentState({ agent: { status: 'blocked' }, isAsking: true }).reason?.kind).toBe(
      'question',
    );
  });

  it('keeps a finished agent done when you also closed it', () => {
    expect(
      agentState({ agent: { status: 'completed', doneAt: iso('2026-09-24T11:00:00Z') } }).phase,
    ).toBe('done');
  });
});

describe('rowStateTone for one waiting agent', () => {
  const questionsRow: RowState = {
    phase: 'waiting',
    reason: { kind: 'openQuestions' },
    ask: { kind: 'answer', question: QUESTION },
  };

  it('keeps the questions row quiet while it still asks for the answer', () => {
    expect(read(questionsRow)).toEqual({
      node: 'question',
      sentence: null,
      tone: 'neutral',
      ask: 'answer',
    });
    expect(isRowNeedingYou({ state: questionsRow })).toBe(true);
  });

  it('keeps the waiting agent amber, the one signal for the question', () => {
    expect(
      rowStateTone({ state: agentState({ agent: { status: 'running' }, isAsking: true }) }),
    ).toBe('warning');
  });
});

describe('rowStateShortSentence', () => {
  const waiting = (reason: RowStateReason): RowState => ({ phase: 'waiting', reason, ask: null });

  it.each<[RowStateReason, string]>([
    [{ kind: 'question', stepLabel: '2' }, 'Needs you'],
    [{ kind: 'awaitingFirstMessage' }, 'Write to start'],
  ])('keeps %o readable in a narrow row as %s', (reason, short) => {
    expect(rowStateShortSentence({ state: waiting(reason) })).toBe(short);
  });

  it('has nothing to say when the full sentence has nothing to say', () => {
    expect(rowStateShortSentence({ state: { phase: 'done', reason: null, ask: null } })).toBeNull();
  });
});

describe('stopped agents', () => {
  it('reads a stopped agent as stopped by you with a Continue ask, never as failed', () => {
    const state = agentState({ agent: { status: 'stopped', stoppedBy: 'you' } });

    expect(read(state)).toEqual({
      node: 'stopped',
      sentence: 'Stopped by you',
      tone: 'neutral',
      ask: 'continue',
    });
    expect(isRowNeedingYou({ state })).toBe(false);
  });

  it('says a restart stopped the agent when the app stopped it', () => {
    const state = agentState({ agent: { status: 'stopped', stoppedBy: 'app' } });

    expect(rowStateSentence({ state })).toBe('Stopped by restart');
    expect(rowStateNode({ state }).label).toBe('Stopped by restart');
  });

  it('still counts an open question as needing you', () => {
    expect(isRowNeedingYou({ state: agentState({ isAsking: true }) })).toBe(true);
  });
});
