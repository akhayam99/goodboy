// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { anAgent } from '@goodboy/types/testing';
import { brandId, type AgentId, type IsoDateTime } from '@goodboy/types';
import { aDelegation, aPlanRow, aView, FIXTURE_NOW } from '../testing/autoViewFixtures';
import { artifactApprovalOf } from './artifactApprovalOf';
import { cardTitleOf } from './cardTitleOf';
import { composerPlaceholderOf } from './composerPlaceholderOf';
import { delegationCardOf } from './delegationCardOf';
import { waitingTextOf } from './waitingTextOf';

const RESULT = {
  schemaVersion: 1,
  declared: { completion: 'done', summary: 'Retry keys are built once per credit.' },
  verified: {
    changedFiles: [
      { path: 'postCredit.ts', ownership: 'attempt' },
      { path: 'applyCredit.ts', ownership: 'attempt' },
    ],
    checks: [
      { name: 'retries a timed out credit once', status: 'pass', source: 'harness' },
      { name: 'rejects a repeated key', status: 'unknown', source: 'child_claim' },
    ],
  },
  artifacts: [
    { id: 'artifact-plan', kind: 'plan', title: 'Retry-safe credit retries', revision: 1 },
  ],
  openQuestions: [{ questionId: 'q1', text: 'Keep the old key format?' }],
  cost: { usd: 0.12, basis: 'reported' },
  reason: null,
};

describe('delegationCardOf', () => {
  it('names the role, the model and the reason of a running child, and no ceiling', () => {
    const child = anAgent({
      id: brandId<AgentId>({ value: 'agent-impl' }),
      startedAt: brandId<IsoDateTime>({ value: new Date(FIXTURE_NOW).toISOString() }),
    });
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({ key: 'impl', role: 'implementer', state: 'running' }),
      childAgent: child,
    });

    expect(card).toMatchObject({
      roleLabel: 'Implementer',
      model: 'opus',
      effort: 'high',
      status: { word: 'Running', isLive: true },
      isOpen: true,
      result: null,
    });
    expect(card).not.toHaveProperty('ceilingUsd');
    expect(card.reason).toContain('idempotency');
  });

  it('names the model and the effort of a child, never its routing id', () => {
    const named = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'x',
        role: 'scout',
        state: 'running',
        model: 'sonnet-5.5',
        effort: 'high',
      }),
      childAgent: null,
    });
    const unknown = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'y',
        role: 'scout',
        state: 'running',
        model: 'ledger-core-1',
      }),
      childAgent: null,
    });

    expect(named.modelLine).toEqual({
      provider: 'anthropic',
      name: 'Sonnet 5.5',
      effort: 'High',
      effortLevel: 'high',
      effortLevels: ['low', 'medium', 'high', 'xhigh', 'max'],
      isUnknown: false,
      rawId: null,
    });
    expect(unknown.modelLine).toMatchObject({
      name: 'Ledger Core 1',
      isUnknown: true,
      rawId: 'ledger-core-1',
    });
  });

  it('maps every delegation state and outcome to one word', () => {
    const wordOf = (
      state: Parameters<typeof aDelegation>[0]['state'],
      outcome?: 'completed' | 'failed' | 'blocked' | 'stopped' | 'timed_out',
    ) =>
      delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation: aDelegation({ key: 'x', role: 'scout', state, outcome: outcome ?? null }),
        childAgent: null,
      }).status.word;

    expect(wordOf('accepted')).toBe('Queued');
    expect(wordOf('awaiting_confirm')).toBe('Needs you');
    expect(wordOf('starting')).toBe('Starting');
    expect(wordOf('running')).toBe('Running');
    expect(wordOf('paused')).toBe('Needs you');
    expect(wordOf('settled', 'completed')).toBe('Done');
    expect(wordOf('settled', 'failed')).toBe('Failed');
    expect(wordOf('settled', 'blocked')).toBe('Idle');
    expect(wordOf('settled', 'stopped')).toBe('Stopped');
    expect(wordOf('settled', 'timed_out')).toBe('Needs you');
  });

  it('reads a returned child as Done once Auto replaced it, on the same word the group reads', () => {
    const delegation = aDelegation({
      key: 'x',
      role: 'scout',
      state: 'settled',
      outcome: 'blocked',
    });

    expect(
      delegationCardOf({ isLeadActive: false, delegation, childAgent: null, isReplaced: true })
        .status.word,
    ).toBe('Done');
  });

  it('reads a returned child result with no Blocked line, and Done once Auto replaced it', () => {
    const delegation = {
      ...aDelegation({ key: 'x', role: 'scout', state: 'settled', outcome: 'blocked' }),
      reason: 'declared_blocked',
      result: { reason: 'declared_blocked', declared: { summary: 'Needs a shell.' } },
    };

    const returned = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation,
      childAgent: null,
    }).result;
    const replaced = delegationCardOf({
      isLeadActive: false,
      delegation,
      childAgent: null,
      isReplaced: true,
    }).result;

    expect(returned?.outcomeLine).toBeNull();
    expect(returned?.reasonText).toBeNull();
    expect(replaced?.outcomeLine?.text).toBe('Done');
    expect(replaced?.reasonText).toBeNull();
    expect(JSON.stringify([returned, replaced])).not.toMatch(/Blocked|declared_blocked/);
  });

  it('keeps a model outcome line from overriding the returned word', () => {
    const delegation = {
      ...aDelegation({ key: 'x', role: 'scout', state: 'settled', outcome: 'blocked' }),
      reason: 'declared_blocked',
      result: {
        reason: 'declared_blocked',
        declared: { summary: '<<outcome>>Blocked: needs a shell<</outcome>>' },
      },
    };

    const returned = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation,
      childAgent: null,
    });
    const replaced = delegationCardOf({
      isLeadActive: false,
      delegation,
      childAgent: null,
      isReplaced: true,
    });

    expect(returned.status.word).toBe('Idle');
    expect(returned.result?.outcomeLine).toBeNull();
    expect(replaced.status.word).toBe('Done');
    expect(replaced.result?.outcomeLine).toMatchObject({ text: 'Done', tone: 'success' });
  });

  it('reads the settled result: summary, files, checks with their source, artifacts, questions, cost', () => {
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'impl',
        role: 'implementer',
        state: 'settled',
        outcome: 'completed',
        settledAt: FIXTURE_NOW + 60_000,
        result: RESULT,
      }),
      childAgent: null,
    });

    expect(card.result).toMatchObject({
      summary: 'Retry keys are built once per credit.',
      changedFileCount: 2,
      questions: ['Keep the old key format?'],
    });
    expect(card.result?.checks).toEqual([
      { name: 'retries a timed out credit once', status: 'pass', isClaimed: false },
      { name: 'rejects a repeated key', status: 'unknown', isClaimed: true },
    ]);
    expect(card.result?.artifacts).toEqual([
      {
        artifactId: 'artifact-plan',
        kind: 'plan',
        title: 'Retry-safe credit retries',
        revision: 1,
      },
    ]);
    expect(card.isOpen).toBe(false);
  });

  it('says that the branch moved online, or that nobody could tell, and nothing when it did not', () => {
    const remoteTextOf = (status: string | null) =>
      delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation: aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
          result: {
            ...RESULT,
            verified: {
              ...RESULT.verified,
              ...(status === null ? {} : { remote: { status, branch: 'ak/ledger-export' } }),
            },
          },
        }),
        childAgent: null,
      }).result?.remoteText;

    expect(remoteTextOf('moved')).toBe('The branch changed online while this agent worked.');
    expect(remoteTextOf('unknown')).toBe("Couldn't check whether the branch changed online.");
    expect(remoteTextOf('unchanged')).toBeNull();
    expect(remoteTextOf(null)).toBeNull();
  });

  it('reads the verdict of the checks, and offers a rerun only where it can describe the work', () => {
    const resultOf = (checksRun: unknown, checks: ReadonlyArray<unknown> = []) =>
      delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation: aDelegation({
          key: 'impl',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
          result: { ...RESULT, verified: { ...RESULT.verified, checks, checksRun } },
        }),
        childAgent: null,
      }).result;

    const red = resultOf({ verdict: 'red', reason: null, commit: 'abc123' }, [
      { name: 'typecheck', status: 'fail', source: 'harness' },
    ]);
    expect(red?.checksText).toBe('Checks red: typecheck');
    expect(red?.checksVerdict).toBe('red');
    expect(red?.canRerunChecks).toBe(true);
    expect(
      resultOf({ verdict: 'not_checked', reason: 'none_ticked', commit: 'abc123' }),
    ).toMatchObject({ checksText: null, canRerunChecks: false });
    expect(
      resultOf({ verdict: 'not_checked', reason: 'tree_dirty', commit: 'abc123' }),
    ).toMatchObject({
      checksText: 'Not checked: the tree has uncommitted changes',
      canRerunChecks: false,
    });
    expect(resultOf(undefined)).toMatchObject({ checksText: null, canRerunChecks: false });
  });

  it('says a failed child in a sentence and shows an estimated cost as estimated', () => {
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'impl',
        role: 'implementer',
        state: 'settled',
        outcome: 'failed',
        result: { reason: 'no_closing_envelope', cost: { usd: 0.5, basis: 'reserved_ceiling' } },
      }),
      childAgent: null,
    });

    expect(card.result?.reasonText).toBe('It ended without saying whether the work was done.');
  });

  it('says a child stopped for no activity kept its work', () => {
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'impl',
        role: 'implementer',
        state: 'settled',
        outcome: 'timed_out',
        result: { reason: 'no_activity' },
      }),
      childAgent: null,
    });

    expect(card.result?.reasonText).toBe('No output for 30 minutes. Its work is kept.');
  });

  it('reads a reason or an artifact kind that names an object key as an unknown word', () => {
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'x',
        role: 'scout',
        state: 'settled',
        outcome: 'failed',
        result: {
          reason: 'constructor',
          artifacts: [{ id: 'artifact-x', kind: 'toString', title: 'Odd one' }],
        },
      }),
      childAgent: null,
    });

    expect(card.result?.reasonText).toBeNull();
    expect(card.result?.artifacts[0]?.kind).toBe('toString');
  });

  it('is tolerant of a result it does not know', () => {
    const card = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'x',
        role: 'scout',
        state: 'settled',
        outcome: 'completed',
        result: 'text',
      }),
      childAgent: null,
    });

    expect(card.result).toBeNull();
  });

  it("carries the Lead's pick with its why and the step size, and nothing new for an older row", () => {
    const delegation = aDelegation({ key: 'x', role: 'implementer', state: 'running' });
    const picked = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: {
        ...delegation,
        request: { ...delegation.request, difficulty: 'standard' },
        routing: {
          provider: 'codex',
          model: 'gpt-6.1-sol',
          effort: 'medium',
          reason: 'Sol fits a standard step.',
          proposal: 'kept',
          source: 'lead',
          modelReason: 'Sol fits a standard step.',
          requested: { provider: 'codex', model: 'gpt-6.1-sol', effort: 'medium' },
        },
      },
      childAgent: null,
    });
    const older = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation,
      childAgent: null,
    });

    expect(picked.stepWord).toBe('Standard step');
    expect(picked.routingWhy).toMatchObject({
      providerLabel: 'Codex',
      whyLabel: 'Why the Lead chose Codex: ',
      why: 'Sol fits a standard step.',
    });
    expect(older.routingWhy).toBeNull();
    expect(older.stepWord).toBeNull();
  });

  it('shows the decision line of a row that carries a weight, in place of the step word', () => {
    const delegation = aDelegation({ key: 'w', role: 'reviewer', state: 'running' });
    const line = 'Heavy · Opus 5.5 · Claude · effort high. First in your order, 85% used.';
    const weighed = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: {
        ...delegation,
        request: { ...delegation.request, difficulty: 'heavy' },
        routing: {
          provider: 'anthropic',
          model: 'opus-5.5',
          effort: 'high',
          reason: line,
          proposal: 'kept',
          source: 'rule',
          weight: 'heavy',
          effortAsked: null,
          requested: { provider: null, model: null, effort: null },
        },
      },
      childAgent: null,
    });

    expect(weighed.decisionLine).toBe(line);
    expect(weighed.stepWord).toBeNull();
  });

  it('keeps the step word and shows no decision line for a row stored before weights', () => {
    const delegation = aDelegation({ key: 'o', role: 'reviewer', state: 'running' });
    const older = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: {
        ...delegation,
        request: { ...delegation.request, difficulty: 'heavy' },
        routing: {
          provider: 'anthropic',
          model: 'opus-5.5',
          effort: 'high',
          reason: 'Claude: first in your order',
          proposal: 'none',
          source: 'rule',
        },
      },
      childAgent: null,
    });

    expect(older.decisionLine).toBeNull();
    expect(older.stepWord).toBe('Heavy step');
  });

  it('titles a revision on the same producer, open and ready', () => {
    const open = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'p',
        role: 'planner',
        state: 'running',
        reviseOf: 'artifact-plan',
        baseRevision: 1,
      }),
      childAgent: null,
    });
    const done = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'p',
        role: 'planner',
        state: 'settled',
        outcome: 'completed',
        reviseOf: 'artifact-plan',
        baseRevision: 1,
      }),
      childAgent: null,
    });
    const failed = delegationCardOf({
      isReplaced: false,
      isLeadActive: false,
      delegation: aDelegation({
        key: 'p',
        role: 'planner',
        state: 'settled',
        outcome: 'failed',
        reviseOf: 'artifact-plan',
        baseRevision: 1,
      }),
      childAgent: null,
    });

    expect(cardTitleOf({ card: open })).toBe('Planner, revising v2');
    expect(cardTitleOf({ card: done })).toBe('Planner, v2 ready');
    expect(cardTitleOf({ card: failed })).toBe('Planner');
  });
});

describe('waiting text and composer line', () => {
  it('says what it waits for, and nothing once the tree is not waiting', () => {
    const waiting = aView({
      phase: 'waiting',
      delegations: [
        aDelegation({ key: 'b', role: 'implementer', state: 'running' }),
        aDelegation({ key: 'c', role: 'tester', state: 'accepted' }),
      ],
    });

    expect(waitingTextOf({ view: waiting })).toBe('Waiting for Implementer and Tester');
    expect(waitingTextOf({ view: aView({ phase: 'merging' }) })).toBe(
      'The Lead is reading the results',
    );
    expect(waitingTextOf({ view: aView({ phase: 'delegating' }) })).toBe('Starting agents');
    expect(waitingTextOf({ view: aView({ phase: 'answering' }) })).toBeNull();
    expect(waitingTextOf({ view: aView({ phase: 'deciding' }) })).toBe('Deciding what to do next');
    expect(waitingTextOf({ view: aView({ phase: 'done' }) })).toBeNull();
    expect(
      waitingTextOf({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) }),
    ).toBeNull();
  });

  it('names the Lead while it waits and points at the plan version while it needs approval', () => {
    const waiting = aView({
      phase: 'waiting',
      delegations: [aDelegation({ key: 'b', role: 'implementer', state: 'running' })],
    });

    expect(composerPlaceholderOf({ view: waiting })).toBe('Message Lead');
    expect(
      composerPlaceholderOf({
        view: aView({ phase: 'waiting', artifacts: [aPlanRow({ revision: 2 })] }),
      }),
    ).toBe('Message Lead, or describe changes to plan v2');
    expect(composerPlaceholderOf({ view: aView({ phase: 'answering' }) })).toBeUndefined();
  });
});

describe('artifactApprovalOf', () => {
  it('says Needs approval, Approved only for the revision that was approved, and Revising', () => {
    expect(artifactApprovalOf({ row: aPlanRow() })?.word).toBe('Needs approval');
    expect(
      artifactApprovalOf({
        row: aPlanRow({ approvalState: 'approved', approvedRevision: 1, revision: 1 }),
      })?.word,
    ).toBe('Approved');
    expect(
      artifactApprovalOf({
        row: aPlanRow({ approvalState: 'approved', approvedRevision: 1, revision: 2 }),
      })?.word,
    ).toBe('Needs approval');
    expect(
      artifactApprovalOf({ row: aPlanRow({ approvalState: 'revising', revision: 1 }) })?.word,
    ).toBe('Revising to v2');
  });
});
