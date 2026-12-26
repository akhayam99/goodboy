// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type OpenQuestion,
  type OpenQuestionId,
  type IsoDateTime,
  type ProviderRunId,
  type TurnState,
} from '@goodboy/types';
import { isRunAskingOf } from './isRunAskingOf';
import { runTurnsOf } from './runTurnsOf';
import { aDelegation, aView } from './testing/autoViewFixtures';

const RUN = brandId<ProviderRunId>({ value: 'run-ask' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const BLOCKED: TurnState = { kind: 'blocked', runId: RUN, blockedAt: AT };
const RUNNING: TurnState = { kind: 'running', runId: RUN, startedAt: AT };

const agent = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
const tester = aDelegation({ key: 'test', role: 'tester', state: 'running' });
const view = aView({ phase: 'waiting', delegations: [agent, tester] });

describe('isRunAskingOf', () => {
  it('is true only while an agent of the run is held on a permission', () => {
    const asking = (turns: Readonly<Record<string, TurnState>>) =>
      isRunAskingOf({ view, turnOf: ({ agentId }) => turns[agentId], questions: [] });

    expect(asking({ [agent.childAgentId]: RUNNING })).toBe(false);
    expect(asking({ [agent.childAgentId]: BLOCKED })).toBe(true);
  });

  it('leaves out an agent that only moved into the run', () => {
    const adopted = aView({ delegations: [{ ...agent, isAdopted: true }] });

    expect(
      isRunAskingOf({
        view: adopted,
        turnOf: ({ agentId }) => (agentId === agent.childAgentId ? BLOCKED : null),
        questions: [],
      }),
    ).toBe(false);
  });
});

describe('isRunAskingOf, questions', () => {
  const questionOf = (over: Partial<OpenQuestion>): OpenQuestion => ({
    id: brandId<OpenQuestionId>({ value: 'oq-retry' }),
    sessionId: view.tree.sessionId,
    createdByAgentId: view.tree.rootAgentId,
    text: 'Where should the retry live?',
    suggestedAnswers: [],
    isBlocking: false,
    userAnswer: null,
    status: 'open',
    createdAt: AT,
    ...over,
  });
  const asking = (question: OpenQuestion) =>
    isRunAskingOf({ view, turnOf: () => RUNNING, questions: [question] });

  it('counts the open question of the Lead and of its agents, no other', () => {
    expect(asking(questionOf({}))).toBe(true);
    expect(asking(questionOf({ createdByAgentId: tester.childAgentId }))).toBe(true);
    expect(asking(questionOf({ status: 'answered' }))).toBe(false);
    expect(
      asking(questionOf({ createdByAgentId: brandId<AgentId>({ value: 'agent-elsewhere' }) })),
    ).toBe(false);
  });
});

describe('runTurnsOf', () => {
  it('keeps the turn of the Lead and of the agents that ask, no other', () => {
    const root = view.tree.rootAgentId;
    const turns = runTurnsOf({
      views: [view],
      turns: {
        [root]: RUNNING,
        [agent.childAgentId]: BLOCKED,
        [tester.childAgentId]: RUNNING,
      },
    });

    expect(turns).toEqual({ [root]: RUNNING, [agent.childAgentId]: BLOCKED });
  });
});
