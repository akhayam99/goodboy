import { describe, expect, it } from 'vitest';
import { parseAutoBlock, parseAutoPlanBlocks } from './autoBlock';
import {
  applyLeadPlanPatch,
  isLeadPlanOwner,
  leadPlanCreateRefusal,
  leadPlanOwnerIdOf,
  type LeadPlan,
} from './leadPlan';
import {
  leadPlanApproachOf,
  leadPlanChangeLineOf,
  leadPlanCreatedLineOf,
  leadPlanMarkdownOf,
  leadPlanSectionOf,
  LEAD_PLAN_NONE_TEXT,
} from './leadPlanText';

const step = (id: string, after: ReadonlyArray<string> = []) => ({
  id,
  title: `Step ${id} of the credit retry`,
  task: `Do ${id} in ledger-core.`,
  after,
});

const PLAN: LeadPlan = {
  approach: 'Change the ledger first, then the notify relay that reads it.',
  steps: [step('1'), step('2', ['1']), step('3', ['2'])],
};

const block = (json: unknown): string => `<<auto>>${JSON.stringify(json)}<</auto>>`;

describe('applyLeadPlanPatch', () => {
  it('adds a step at the end', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'add', step: step('4', ['3']) }],
      lockedIds: [],
      liveIds: [],
    });

    expect(outcome).toMatchObject({ kind: 'ok', changes: [{ kind: 'added', id: '4' }] });
    expect(outcome.kind === 'ok' ? outcome.plan.steps.map((entry) => entry.id) : []).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
  });

  it('splits a step in place and moves its dependents to the parts', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'split', step: '2', into: [step('2a'), step('2b')] }],
      lockedIds: [],
      liveIds: [],
    });

    if (outcome.kind !== 'ok') {
      throw new Error('expected the patch to apply');
    }
    expect(outcome.plan.steps.map((entry) => entry.id)).toEqual(['1', '2a', '2b', '3']);
    expect(outcome.plan.steps.find((entry) => entry.id === '2a')?.after).toEqual(['1']);
    expect(outcome.plan.steps.find((entry) => entry.id === '3')?.after).toEqual(['2a', '2b']);
  });

  it('drops a step and hands its own order to the steps after it', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'drop', step: '2', reason: 'the relay needs no change' }],
      lockedIds: [],
      liveIds: [],
    });

    if (outcome.kind !== 'ok') {
      throw new Error('expected the patch to apply');
    }
    expect(outcome.plan.steps.map((entry) => entry.id)).toEqual(['1', '3']);
    expect(outcome.plan.steps.find((entry) => entry.id === '3')?.after).toEqual(['1']);
  });

  it('refuses the whole patch when one op fails, so the old plan stays', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [
        { op: 'drop', step: '3', reason: 'not needed' },
        { op: 'drop', step: '9', reason: 'gone' },
      ],
      lockedIds: [],
      liveIds: [],
    });

    expect(outcome).toEqual({ kind: 'refused', message: 'step 9 is not a step of this plan' });
  });

  it('refuses to split a step that has an agent', () => {
    const split = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'split', step: '1', into: [step('1a'), step('1b')] }],
      lockedIds: ['1'],
      liveIds: [],
    });

    expect(split).toMatchObject({ kind: 'refused' });
  });

  it('refuses to drop a step whose agent is still working', () => {
    const drop = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'drop', step: '1', reason: 'late' }],
      lockedIds: ['1'],
      liveIds: ['1'],
    });

    expect(drop).toMatchObject({ kind: 'refused' });
  });

  it('drops a step whose agents have all settled when the drop gives a reason', () => {
    const drop = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'drop', step: '1', reason: 'The user dropped the backend.' }],
      lockedIds: ['1'],
      liveIds: [],
    });

    expect(drop).toMatchObject({
      kind: 'ok',
      changes: [{ kind: 'dropped', id: '1', reason: 'The user dropped the backend.' }],
    });
  });

  it('asks for a reason to drop a step that has settled agents', () => {
    const drop = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'drop', step: '1', reason: ' ' }],
      lockedIds: ['1'],
      liveIds: [],
    });

    expect(drop).toMatchObject({
      kind: 'refused',
      message: expect.stringContaining('needs a reason'),
    });
  });

  it('refuses a duplicate id, a split into one part and an unknown order', () => {
    const duplicate = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'add', step: step('2') }],
      lockedIds: [],
      liveIds: [],
    });
    const single = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'split', step: '3', into: [step('3a')] }],
      lockedIds: [],
      liveIds: [],
    });
    const unknown = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'add', step: step('4', ['9']) }],
      lockedIds: [],
      liveIds: [],
    });

    expect(duplicate).toMatchObject({ kind: 'refused', message: 'step 2 already exists' });
    expect(single).toMatchObject({ kind: 'refused' });
    expect(unknown).toMatchObject({ kind: 'refused' });
  });

  it('keeps one step at least', () => {
    const outcome = applyLeadPlanPatch({
      plan: { ...PLAN, steps: [step('1')] },
      ops: [{ op: 'drop', step: '1', reason: 'none' }],
      lockedIds: [],
      liveIds: [],
    });

    expect(outcome).toMatchObject({ kind: 'refused' });
  });
});

describe('leadPlanCreateRefusal', () => {
  it('asks for at least 2 steps, so work with no parts takes no plan', () => {
    expect(leadPlanCreateRefusal({ steps: [step('1')] })).toContain('at least 2 steps');
    expect(leadPlanCreateRefusal({ steps: [step('1'), step('2')] })).toBeNull();
  });

  it('refuses an order that waits for itself', () => {
    expect(leadPlanCreateRefusal({ steps: [step('1', ['2']), step('2', ['1'])] })).toContain(
      'waits for itself',
    );
  });

  it('refuses a repeated id and an order that names a missing step', () => {
    expect(leadPlanCreateRefusal({ steps: [step('1'), step('1')] })).toBe('step 1 appears twice');
    expect(leadPlanCreateRefusal({ steps: [step('1', ['7']), step('2')] })).toContain('7');
  });
});

describe('the plan text', () => {
  it('writes markdown that gives the approach back', () => {
    const text = leadPlanMarkdownOf({ plan: PLAN });

    expect(leadPlanApproachOf({ sourceText: text })).toBe(PLAN.approach);
    expect(text).toContain('- 2 Step 2 of the credit retry: Do 2 in ledger-core. (after 1)');
  });

  it('says a change in one line', () => {
    const line = leadPlanChangeLineOf({
      revision: 3,
      changes: [
        { kind: 'added', id: '4' },
        { kind: 'split', id: '2', into: ['2a', '2b'] },
        { kind: 'dropped', id: '3', reason: 'not needed' },
      ],
    });

    expect(line).toBe('Plan v3: added 4, split 2 into 2a and 2b, dropped 3 (not needed)');
    expect(line).not.toContain('\n');
    expect(leadPlanCreatedLineOf({ plan: PLAN })).toBe('Plan v1: 3 steps');
  });

  it('says no approval is needed when the user is never asked', () => {
    const section = leadPlanSectionOf({
      artifactId: 'plan-harborline',
      revision: 1,
      approval: 'needs_approval',
      isApprovalAsked: false,
      plan: PLAN,
      agents: [],
    });

    expect(section).toContain('plan-harborline v1, no approval needed.');
  });

  it('shows the Lead each step with its agent, the version and the approval', () => {
    const section = leadPlanSectionOf({
      artifactId: 'plan-harborline',
      revision: 2,
      approval: 'needs_approval',
      isApprovalAsked: true,
      plan: PLAN,
      agents: [
        {
          stepId: '1',
          delegationId: 'delegation-1',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
        },
      ],
    });

    expect(section).toContain('plan-harborline v2, waiting for the user to approve it');
    expect(section).toContain('- 1 Step 1 of the credit retry: delegation-1 implementer completed');
    expect(section).toContain('- 3 Step 3 of the credit retry, after 2: no agent yet');
  });
});

describe('the plan lesson', () => {
  it('says when a plan is worth it and shows the block to write', () => {
    expect(LEAD_PLAN_NONE_TEXT).toContain('only when the work has parts');
    expect(LEAD_PLAN_NONE_TEXT).toContain('"action":"plan"');
    expect(LEAD_PLAN_NONE_TEXT).toContain('"step":"<id>"');
  });
});

describe('the plan block', () => {
  it('reads a plan, then a change of it', () => {
    const create = parseAutoBlock({
      text: block({
        action: 'plan',
        title: 'Credit retry',
        approach: PLAN.approach,
        steps: PLAN.steps,
      }),
    });
    const patch = parseAutoBlock({
      text: block({
        action: 'plan',
        artifact: 'plan-harborline',
        revision: 2,
        patch: [{ op: 'drop', step: '3', reason: 'done elsewhere' }],
      }),
    });

    expect(create).toMatchObject({
      kind: 'block',
      block: { action: 'plan', plan: { kind: 'create', title: 'Credit retry' } },
    });
    expect(patch).toMatchObject({
      kind: 'block',
      block: {
        action: 'plan',
        plan: { kind: 'patch', artifact: 'plan-harborline', revision: 2 },
      },
    });
  });

  it('refuses a plan of one step and a bad step id', () => {
    const single = parseAutoBlock({
      text: block({
        action: 'plan',
        title: 'Credit retry',
        approach: 'One thing.',
        steps: [step('1')],
      }),
    });
    const badId = parseAutoBlock({
      text: block({
        action: 'plan',
        title: 'Credit retry',
        approach: 'Two things.',
        steps: [step('Step One'), step('2')],
      }),
    });

    expect(single).toMatchObject({ kind: 'invalid' });
    expect(badId).toMatchObject({ kind: 'invalid' });
  });

  it('refuses a change with no version', () => {
    const outcome = parseAutoBlock({
      text: block({
        action: 'plan',
        artifact: 'plan-harborline',
        patch: [{ op: 'drop', step: '3' }],
      }),
    });

    expect(outcome).toMatchObject({ kind: 'invalid' });
  });

  it('reads the plan written before the last block', () => {
    const text = `${block({ action: 'plan', title: 'Credit retry', approach: PLAN.approach, steps: PLAN.steps })}\n${block({ action: 'delegate', children: [] })}`;

    const earlier = parseAutoPlanBlocks({ text });

    expect(earlier).toHaveLength(1);
    expect(earlier[0]).toMatchObject({ kind: 'block', block: { action: 'plan' } });
  });
});

describe('the owner mark of the Lead plan', () => {
  it('is set by the Lead plan write and by no other owner id', () => {
    const uuid = '2f6c1c1e-8d0f-4f6e-9a57-3c1d7b0a9e11';

    expect(isLeadPlanOwner({ ownerDelegationId: uuid })).toBe(false);
    expect(isLeadPlanOwner({ ownerDelegationId: 'delegation-planner' })).toBe(false);
    expect(isLeadPlanOwner({ ownerDelegationId: leadPlanOwnerIdOf({ artifactId: uuid }) })).toBe(
      true,
    );
  });
});
