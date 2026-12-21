import { describe, expect, it } from 'vitest';
import { aDelegation } from '../testing/autoViewFixtures';
import type { AgentRowState } from './agentRowStateOf';
import { autoCardHeadOf } from './autoCardHeadOf';

const WORDS: ReadonlyArray<{ state: AgentRowState; word: string }> = [
  { state: 'failed', word: 'Failed' },
  { state: 'needsYou', word: 'Needs you' },
  { state: 'stopped', word: 'Stopped' },
];

describe('autoCardHeadOf', () => {
  it('names a planner only card Plan', () => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'planner', role: 'planner', state: 'settled', outcome: 'completed' }),
        ],
        states: ['done'],
      }),
    ).toEqual({ name: 'Plan', meta: '1 agent', word: 'Done', isWordShown: false, isOpen: false });
  });
  it('leaves the state word to the row when the card holds one agent', () => {
    const head = autoCardHeadOf({
      delegations: [aDelegation({ key: 'planner', role: 'planner', state: 'awaiting_confirm' })],
      states: ['needsYou'],
    });
    expect(head.word).toBe('Needs you');
    expect(head.isWordShown).toBe(false);
  });
  it('names a card with a writer Build', () => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
          aDelegation({ key: 'test', role: 'tester', state: 'settled', outcome: 'completed' }),
        ],
        states: ['running', 'done'],
      }),
    ).toEqual({
      name: 'Build',
      meta: '2 agents',
      word: 'Running',
      isWordShown: true,
      isOpen: true,
    });
  });
  it.each(['ci-fixer', 'docs', 'scribe'])('names a %s batch Build', (role) => {
    expect(
      autoCardHeadOf({
        delegations: [aDelegation({ key: role, role, state: 'settled', outcome: 'completed' })],
        states: ['done'],
      }).name,
    ).toBe('Build');
  });
  it('names a reviewer card Review', () => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'review', role: 'reviewer', state: 'settled', outcome: 'completed' }),
        ],
        states: ['done'],
      }).name,
    ).toBe('Review');
  });
  it.each(WORDS)('says $word when a settled row is $state', ({ state, word }) => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'a', role: 'implementer', state: 'settled', outcome: 'completed' }),
          aDelegation({ key: 'b', role: 'implementer', state: 'settled', outcome: 'completed' }),
        ],
        states: ['done', state],
      }).word,
    ).toBe(word);
  });
  it('shows no word when every row is done', () => {
    const head = autoCardHeadOf({
      delegations: [
        aDelegation({ key: 'a', role: 'implementer', state: 'settled', outcome: 'blocked' }),
        aDelegation({ key: 'b', role: 'implementer', state: 'settled', outcome: 'completed' }),
      ],
      states: ['done', 'done'],
    });
    expect(head.word).toBe('Done');
    expect(head.isWordShown).toBe(false);
  });
  it('puts Needs you before a failure and a running child', () => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'ask', role: 'tester', state: 'paused' }),
          aDelegation({ key: 'failed', role: 'implementer', state: 'settled', outcome: 'failed' }),
          aDelegation({ key: 'live', role: 'reviewer', state: 'running' }),
        ],
        states: ['needsYou', 'failed', 'running'],
      }).word,
    ).toBe('Needs you');
  });
  it('puts a running child before a failed one', () => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'failed', role: 'implementer', state: 'settled', outcome: 'failed' }),
          aDelegation({ key: 'live', role: 'tester', state: 'running' }),
        ],
        states: ['failed', 'running'],
      }).word,
    ).toBe('Running');
  });
  it('never says Failed while the Lead is active', () => {
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'failed', role: 'implementer', state: 'settled', outcome: 'failed' }),
        ],
        states: ['leadHandling'],
        isLeadActive: true,
      }).word,
    ).toBe('Running');
    expect(
      autoCardHeadOf({
        delegations: [
          aDelegation({ key: 'failed', role: 'implementer', state: 'settled', outcome: 'failed' }),
        ],
        states: ['failed'],
        isLeadActive: true,
      }).word,
    ).not.toBe('Failed');
  });
});
