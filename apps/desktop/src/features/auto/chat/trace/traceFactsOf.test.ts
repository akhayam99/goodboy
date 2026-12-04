// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aLeadPlanRow } from '../../testing/traceFixtures';
import { traceFactsOf } from './traceFactsOf';
import { traceSegmentsOf } from './traceSegmentsOf';

const planOf = () => {
  const view = aView({
    artifacts: [
      aLeadPlanRow({
        revision: 1,
        steps: [
          { id: '1', title: 'a' },
          { id: '2', title: 'b' },
        ],
      }),
    ],
  });
  const segment = traceSegmentsOf({ view })[0];
  if (segment === undefined) {
    throw new Error('no trace');
  }
  return segment.model;
};

describe('traceFactsOf', () => {
  it('says waiting for approval until the plan is approved, then starting', () => {
    const trace = planOf();

    expect(traceFactsOf({ trace, isAwaitingApproval: true })).toBe(
      '2 steps · waiting for approval',
    );
    expect(traceFactsOf({ trace, isAwaitingApproval: false })).toBe('2 steps · starting');
  });
});
