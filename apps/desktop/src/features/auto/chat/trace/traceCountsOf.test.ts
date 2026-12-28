// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../testing/traceFixtures';
import { planLinesOf } from '../../../session/components/LeadPage/LeadSteps/planLinesOf';
import { traceCountsOf } from './traceCountsOf';
import { traceSegmentsOf } from './traceSegmentsOf';

const STEPS = [
  { id: '1', title: 'Find the entry points' },
  { id: '2', title: 'Cap the retries' },
];

type NotedParams = {
  readonly role?: string;
};

const notedStep = ({ role = 'implementer' }: NotedParams = {}) => ({
  ...aStep({ key: 'a', step: '1', planRevision: 1, role }),
  reason: 'delivered_with_note',
});

type ViewParams = {
  readonly delegations: ReadonlyArray<ReturnType<typeof aStep>>;
};

const readOf = ({ delegations }: ViewParams) => {
  const view = aView({ artifacts: [aLeadPlanRow({ revision: 1, steps: STEPS })], delegations });
  const [segment] = traceSegmentsOf({ view });
  if (segment === undefined) {
    throw new Error('a plan was expected');
  }
  return {
    done: traceCountsOf({ trace: segment.model }).done,
    states: planLinesOf({ view })?.map((line) => line.state),
  };
};

describe('a plan step', () => {
  it('is not done when its writer went back with a part it could not do', () => {
    expect(readOf({ delegations: [notedStep()] })).toEqual({
      done: 0,
      states: ['attention', 'queued'],
    });
  });

  it('is done once a later agent finished it', () => {
    const later = aStep({ key: 'b', step: '1', planRevision: 1, at: 9_000 });

    expect(readOf({ delegations: [notedStep(), later] })).toEqual({
      done: 2,
      states: ['done', 'queued'],
    });
  });

  it('stays done for a report that came with a note', () => {
    expect(readOf({ delegations: [notedStep({ role: 'planner' })] })).toEqual({
      done: 1,
      states: ['done', 'queued'],
    });
  });
});
