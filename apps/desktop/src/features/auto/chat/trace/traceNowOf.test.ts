// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../testing/traceFixtures';
import { traceNowOf } from './traceNowOf';
import { traceSegmentsOf } from './traceSegmentsOf';

describe('traceNowOf', () => {
  it('reads the step, the total of the plan and how many run', () => {
    const steps = Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), title: `t${i + 1}` }));
    const segments = traceSegmentsOf({
      view: aView({
        artifacts: [aLeadPlanRow({ revision: 2, steps })],
        delegations: [
          aStep({ key: 'a', step: '6', at: 1_000, planRevision: 2 }),
          aStep({ key: 'b', step: '7a', at: 2_000, state: 'running', planRevision: 2 }),
          aStep({ key: 'c', step: '7b', at: 2_001, state: 'running', planRevision: 2 }),
        ],
      }),
    });

    expect(traceNowOf({ segments })).toMatchObject({
      step: 7,
      total: 10,
      runningCount: 2,
      sentence: '2 agents working, 1 of 12 done',
    });
  });

  it('says nothing when no agent runs', () => {
    const segments = traceSegmentsOf({
      view: aView({
        delegations: [
          aStep({ key: 'a', step: '1' }),
          aStep({ key: 'b', step: '2', state: 'accepted' }),
        ],
      }),
    });

    expect(traceNowOf({ segments })).toBeNull();
  });
});
