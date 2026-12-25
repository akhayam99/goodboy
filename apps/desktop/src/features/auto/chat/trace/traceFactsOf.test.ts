// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { isAutoPlanStartedOf } from '../../isAutoPlanStartedOf';
import { aDelegation, aView, FIXTURE_NOW } from '../../testing/autoViewFixtures';
import { aLeadPlanRow } from '../../testing/traceFixtures';
import { traceFactsOf } from './traceFactsOf';
import { traceSegmentsOf } from './traceSegmentsOf';

const PLAN = aLeadPlanRow({
  revision: 1,
  steps: [
    { id: '1', title: 'a' },
    { id: '2', title: 'b' },
  ],
});

const WAITING = aView({ artifacts: [PLAN] });

const planOf = () => {
  const segment = traceSegmentsOf({ view: WAITING })[0];
  if (segment === undefined) {
    throw new Error('no trace');
  }
  return segment.model;
};

type FactsParams = {
  readonly view: AutoTreeView;
};

const factsOf = ({ view }: FactsParams): string =>
  traceFactsOf({ trace: planOf(), isPlanStarted: isAutoPlanStartedOf({ view }) });

describe('traceFactsOf', () => {
  it('says waiting for approval until the plan is approved, then starting', () => {
    const approved = aView({
      artifacts: [
        {
          ...PLAN,
          artifact: { ...PLAN.artifact, approvalState: 'approved', approvedRevision: 1 },
        },
      ],
    });

    expect(factsOf({ view: WAITING })).toBe('2 steps · waiting for approval');
    expect(factsOf({ view: approved })).toBe('2 steps · starting');
    expect(factsOf({ view: { ...WAITING, level: 4 } })).toBe('2 steps · starting');
  });

  it('keeps waiting for approval after you ask for changes or a revision fails', () => {
    const asked = {
      ...WAITING,
      sentChange: { artifactId: 'artifact-plan', revision: 1, isChange: true },
    };
    const planner = aDelegation({
      key: 'planner-2',
      role: 'planner',
      state: 'settled',
      outcome: 'failed',
    });
    const failed = aView({
      artifacts: [PLAN],
      delegations: [{ ...planner, createdAt: FIXTURE_NOW + 1_000 }],
    });

    expect(factsOf({ view: asked })).toBe('2 steps · waiting for approval');
    expect(factsOf({ view: failed })).toBe('2 steps · waiting for approval');
  });
});
