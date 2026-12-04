import { describe, expect, it } from 'vitest';
import { parseAutoBlock, parseAutoPlanBlocks } from './autoBlock';
import { applyLeadPlanPatch, leadPlanCreateRefusal, type LeadPlan } from './leadPlan';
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
  steps: [step('s1'), step('s2', ['s1']), step('s3', ['s2'])],
};

const block = (json: unknown): string => `<<auto>>${JSON.stringify(json)}<</auto>>`;

describe('applyLeadPlanPatch', () => {
  it('adds a step at the end', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'add', step: step('s4', ['s3']) }],
      lockedIds: [],
    });

    expect(outcome).toMatchObject({ kind: 'ok', changes: [{ kind: 'added', id: 's4' }] });
    expect(outcome.kind === 'ok' ? outcome.plan.steps.map((entry) => entry.id) : []).toEqual([
      's1',
      's2',
      's3',
      's4',
    ]);
  });

  it('splits a step in place and moves its dependents to the parts', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'split', step: 's2', into: [step('s2a'), step('s2b')] }],
      lockedIds: [],
    });

    if (outcome.kind !== 'ok') {
      throw new Error('expected the patch to apply');
    }
    expect(outcome.plan.steps.map((entry) => entry.id)).toEqual(['s1', 's2a', 's2b', 's3']);
    expect(outcome.plan.steps.find((entry) => entry.id === 's2a')?.after).toEqual(['s1']);
    expect(outcome.plan.steps.find((entry) => entry.id === 's3')?.after).toEqual(['s2a', 's2b']);
  });

  it('drops a step and hands its own order to the steps after it', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'drop', step: 's2', reason: 'the relay needs no change' }],
      lockedIds: [],
    });

    if (outcome.kind !== 'ok') {
      throw new Error('expected the patch to apply');
    }
    expect(outcome.plan.steps.map((entry) => entry.id)).toEqual(['s1', 's3']);
    expect(outcome.plan.steps.find((entry) => entry.id === 's3')?.after).toEqual(['s1']);
  });

  it('refuses the whole patch when one op fails, so the old plan stays', () => {
    const outcome = applyLeadPlanPatch({
      plan: PLAN,
      ops: [
        { op: 'drop', step: 's3', reason: 'not needed' },
        { op: 'drop', step: 's9', reason: 'gone' },
      ],
      lockedIds: [],
    });

    expect(outcome).toEqual({ kind: 'refused', message: 'step s9 is not a step of this plan' });
  });

  it('refuses to split or drop a step that has an agent', () => {
    const split = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'split', step: 's1', into: [step('s1a'), step('s1b')] }],
      lockedIds: ['s1'],
    });
    const drop = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'drop', step: 's1', reason: 'late' }],
      lockedIds: ['s1'],
    });

    expect(split).toMatchObject({ kind: 'refused' });
    expect(drop).toMatchObject({ kind: 'refused' });
  });

  it('refuses a duplicate id, a split into one part and an unknown order', () => {
    const duplicate = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'add', step: step('s2') }],
      lockedIds: [],
    });
    const single = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'split', step: 's3', into: [step('s3a')] }],
      lockedIds: [],
    });
    const unknown = applyLeadPlanPatch({
      plan: PLAN,
      ops: [{ op: 'add', step: step('s4', ['s9']) }],
      lockedIds: [],
    });

    expect(duplicate).toMatchObject({ kind: 'refused', message: 'step s2 already exists' });
    expect(single).toMatchObject({ kind: 'refused' });
    expect(unknown).toMatchObject({ kind: 'refused' });
  });

  it('keeps one step at least', () => {
    const outcome = applyLeadPlanPatch({
      plan: { ...PLAN, steps: [step('s1')] },
      ops: [{ op: 'drop', step: 's1', reason: 'none' }],
      lockedIds: [],
    });

    expect(outcome).toMatchObject({ kind: 'refused' });
  });
});

describe('leadPlanCreateRefusal', () => {
  it('asks for at least 2 steps, so work with no parts takes no plan', () => {
    expect(leadPlanCreateRefusal({ steps: [step('s1')] })).toContain('at least 2 steps');
    expect(leadPlanCreateRefusal({ steps: [step('s1'), step('s2')] })).toBeNull();
  });

  it('refuses a repeated id and an order that names a missing step', () => {
    expect(leadPlanCreateRefusal({ steps: [step('s1'), step('s1')] })).toBe(
      'step s1 appears twice',
    );
    expect(leadPlanCreateRefusal({ steps: [step('s1', ['s7']), step('s2')] })).toContain('s7');
  });
});

describe('the plan text', () => {
  it('writes markdown that gives the approach back', () => {
    const text = leadPlanMarkdownOf({ plan: PLAN });

    expect(leadPlanApproachOf({ sourceText: text })).toBe(PLAN.approach);
    expect(text).toContain('- s2 Step s2 of the credit retry: Do s2 in ledger-core. (after s1)');
  });

  it('says a change in one line', () => {
    const line = leadPlanChangeLineOf({
      revision: 3,
      changes: [
        { kind: 'added', id: 's4' },
        { kind: 'split', id: 's2', into: ['s2a', 's2b'] },
        { kind: 'dropped', id: 's3', reason: 'not needed' },
      ],
    });

    expect(line).toBe('Plan v3: added s4, split s2 into s2a and s2b, dropped s3 (not needed)');
    expect(line).not.toContain('\n');
    expect(leadPlanCreatedLineOf({ plan: PLAN })).toBe('Plan v1: 3 steps');
  });

  it('shows the Lead each step with its agent, the version and the approval', () => {
    const section = leadPlanSectionOf({
      artifactId: 'plan-harborline',
      revision: 2,
      approval: 'needs_approval',
      plan: PLAN,
      agents: [
        {
          stepId: 's1',
          delegationId: 'delegation-1',
          role: 'implementer',
          state: 'settled',
          outcome: 'completed',
        },
      ],
    });

    expect(section).toContain('plan-harborline v2, waiting for the user to approve it');
    expect(section).toContain(
      '- s1 Step s1 of the credit retry: delegation-1 implementer completed',
    );
    expect(section).toContain('- s3 Step s3 of the credit retry, after s2: no agent yet');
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
        patch: [{ op: 'drop', step: 's3', reason: 'done elsewhere' }],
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
        steps: [step('s1')],
      }),
    });
    const badId = parseAutoBlock({
      text: block({
        action: 'plan',
        title: 'Credit retry',
        approach: 'Two things.',
        steps: [step('Step One'), step('s2')],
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
        patch: [{ op: 'drop', step: 's3' }],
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
