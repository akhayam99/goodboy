import { describe, expect, it } from 'vitest';
import type { Plan, PlanStep, StepStatus } from '../commands/plan';
import { cardStepsOf } from './cardStepsOf';

const stepOf = (index: number, status: StepStatus, describeText: string | null): PlanStep => ({
  index,
  commandId: 'pullRequest.merge',
  raw: {},
  status,
  describe: describeText,
  resolved: null,
  picked: {},
  pending: null,
  isConfirmed: false,
  outcome: null,
  reason: null,
  undoId: null,
  inverse: null,
  seen: null,
});

const planOf = (statuses: ReadonlyArray<StepStatus>): Plan => ({
  id: 'plan',
  utterance: 'merge them',
  language: 'en',
  source: 'voice',
  status: 'running',
  screen: { sessionId: null },
  steps: statuses.map((status, index) => stepOf(index, status, `Merge #${index}`)),
});

const shownOf = (statuses: ReadonlyArray<StepStatus>) => {
  const { rows, more } = cardStepsOf({ plan: planOf(statuses) });
  return { indexes: rows.map((row) => row.index), more };
};

describe('the steps on the small card', () => {
  it('draws no list for one act', () => {
    expect(shownOf(['needs'])).toEqual({ indexes: [], more: 0 });
  });

  it('keeps the step at work in view when there are many, and counts the rest', () => {
    expect(shownOf(['needs', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting'])).toEqual({
      indexes: [0, 1, 2, 3],
      more: 2,
    });
    expect(shownOf(['done', 'done', 'done', 'needs', 'waiting', 'waiting', 'waiting'])).toEqual({
      indexes: [2, 3, 4, 5],
      more: 1,
    });
    expect(shownOf(['done', 'done', 'done', 'done', 'needs'])).toEqual({
      indexes: [1, 2, 3, 4],
      more: 0,
    });
  });

  it('leaves out a step the open question already names', () => {
    const plan = planOf(['needs', 'waiting', 'waiting']);
    const covers = [{ index: 1, text: 'Merge #1', args: {}, seen: null }];
    const pending = { kind: 'confirm', text: 'Merge #0', verb: 'Merge', covers } as const;
    const steps = plan.steps.map((step) => (step.index === 0 ? { ...step, pending } : step));
    expect(cardStepsOf({ plan: { ...plan, steps } }).rows.map((row) => row.index)).toEqual([0, 2]);
  });

  it('names a step that has no words yet by its command', () => {
    const plan = planOf(['needs', 'waiting']);
    const steps = [plan.steps[0], stepOf(1, 'waiting', null)].flatMap((step) => step ?? []);
    expect(cardStepsOf({ plan: { ...plan, steps } }).rows[1]?.text).toBe('Merge pull request');
  });
});
