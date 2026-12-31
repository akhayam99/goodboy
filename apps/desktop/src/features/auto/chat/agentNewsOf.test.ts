import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation } from '../testing/autoViewFixtures';
import { agentCardOf } from './agentCardOf';
import { agentNewsOf } from './agentNewsOf';
import { agentRowStateOf } from './agentRowStateOf';
import { delegationCardOf } from './delegationCardOf';

type NewsParams = Partial<Omit<Parameters<typeof agentNewsOf>[0], 'card' | 'lines'>> & {
  readonly delegation: AutoDelegation;
  readonly isLeadActive?: boolean;
};

const newsOf = ({ delegation, isLeadActive = false, ...rest }: NewsParams): string => {
  const card = delegationCardOf({ delegation, childAgent: null, isReplaced: false, isLeadActive });
  return agentNewsOf({
    card,
    lines: agentCardOf({ card }),
    state: agentRowStateOf({ card }),
    places: [],
    revision: null,
    handoff: null,
    reason: null,
    closed: null,
    isStoppedByUser: false,
    phrase: null,
    moreWork: null,
    helperCount: 0,
    ...rest,
  });
};

type SettledParams = {
  readonly outcome: NonNullable<AutoDelegation['outcome']>;
  readonly summary?: string;
  readonly verified?: Readonly<Record<string, unknown>>;
};

const settledOf = ({ outcome, summary, verified = {} }: SettledParams): AutoDelegation =>
  aDelegation({
    key: 'impl',
    role: 'implementer',
    state: 'settled',
    outcome,
    settledAt: 1,
    result: { schemaVersion: 1, declared: { summary }, verified },
  });

const RUNNING = aDelegation({ key: 'impl', role: 'implementer', state: 'running' });
const RED = {
  checks: [{ name: 'lint', status: 'fail', source: 'harness' }],
  checksRun: { verdict: 'red', reason: null, commit: 'a1b2c3d' },
};

describe('agentNewsOf', () => {
  it('says what a running agent does now, with its helpers', () => {
    expect(newsOf({ delegation: RUNNING, phrase: 'Running pnpm test' })).toBe('Running pnpm test');
    expect(newsOf({ delegation: RUNNING, phrase: 'Running pnpm test', helperCount: 1 })).toBe(
      'Running pnpm test, with 1 helper',
    );
    expect(newsOf({ delegation: RUNNING, helperCount: 2 })).toBe('Working, with 2 helpers');
  });

  it('says the new work until the first tool runs, then the tool', () => {
    const moreWork = 'cover refunds too';

    expect(newsOf({ delegation: RUNNING, moreWork })).toBe('New work: cover refunds too');
    expect(newsOf({ delegation: RUNNING, moreWork, phrase: 'Reading refunds.ts' })).toBe(
      'Reading refunds.ts',
    );
  });

  it('says that a starting agent waits for its folder, never only that it starts', () => {
    const starting = aDelegation({ key: 'impl', role: 'implementer', state: 'starting' });

    expect(newsOf({ delegation: starting, isFolderHeld: true })).toBe(
      'Waits for its folder: another agent writes there now',
    );
    expect(newsOf({ delegation: starting })).not.toContain('folder');
  });

  it('says what a done agent found, and Done when it said nothing', () => {
    expect(newsOf({ delegation: settledOf({ outcome: 'completed', summary: 'One guard.' }) })).toBe(
      'One guard.',
    );
    expect(newsOf({ delegation: settledOf({ outcome: 'completed' }) })).toBe('Done');
  });

  it('keeps red checks on the line of a done agent', () => {
    const counted = settledOf({ outcome: 'completed', summary: 'One guard.', verified: RED });
    const told = {
      ...counted,
      result: {
        schemaVersion: 1,
        declared: { envelope: { verdict: 'ok', said: 'One guard.', needs: '', notes: [] } },
        verified: RED,
      },
    };

    expect(newsOf({ delegation: counted })).toBe('lint failed.');
    expect(newsOf({ delegation: told })).toBe('lint failed. One guard.');
  });

  it('says who has a failed agent in hand', () => {
    const delegation = settledOf({ outcome: 'failed', summary: 'Two tests still fail' });

    expect(newsOf({ delegation })).toBe('Failed: Two tests still fail');
    expect(newsOf({ delegation, isLeadActive: true })).toBe(
      'Two tests still fail. The Lead is on it.',
    );
  });

  it('says who stopped it', () => {
    const delegation = settledOf({ outcome: 'stopped' });

    expect(newsOf({ delegation })).toBe('It was stopped. What it wrote is kept.');
    expect(newsOf({ delegation, isStoppedByUser: true })).toBe(
      'You stopped it. What it wrote is kept.',
    );
    expect(newsOf({ delegation, isStoppedByUser: true, isInBrowser: true })).toBe(
      'You stopped it.',
    );
  });

  it('says why the Lead closed it', () => {
    const closed = { as: 'skipped', reason: 'The fix covers it' } as const;

    expect(newsOf({ delegation: settledOf({ outcome: 'blocked' }), closed })).toBe(
      'Skipped by the Lead: The fix covers it.',
    );
  });
});
