// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aStep } from '../../testing/traceFixtures';
import { traceModelOf } from './traceModelOf';
import { traceNowOf } from './traceNowOf';

describe('traceNowOf', () => {
  it('reads the step, the total and how many run', () => {
    const trace = traceModelOf({
      view: aView({
        delegations: [
          aStep({ key: 'a', step: '6', at: 1_000 }),
          aStep({ key: 'b', step: '7a', at: 2_000, state: 'running' }),
          aStep({ key: 'c', step: '7b', at: 2_001, state: 'running' }),
          aStep({ key: 'd', step: '10', at: 3_000, state: 'accepted' }),
        ],
      }),
    });

    expect(trace === null ? null : traceNowOf({ trace })).toMatchObject({
      step: 7,
      total: 10,
      runningCount: 2,
      sentence: 'Now: step 7 of 10 · 2 running',
    });
  });

  it('says nothing when no agent runs', () => {
    const trace = traceModelOf({
      view: aView({
        delegations: [
          aStep({ key: 'a', step: '1' }),
          aStep({ key: 'b', step: '2', state: 'accepted' }),
        ],
      }),
    });

    expect(trace === null ? 'none' : traceNowOf({ trace })).toBeNull();
  });
});
