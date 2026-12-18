// @vitest-environment node
import type { AutoDelegation } from '@goodboy/db';
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aLeadPlanRow, aStep } from '../../testing/traceFixtures';
import { traceSegmentsOf } from './traceSegmentsOf';
import { traceWaitsForOf } from './traceWaitsForOf';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const lastWaitOf = ({ delegations }: Params): string | null => {
  const all = traceSegmentsOf({ view: aView({ delegations }) })[0]?.model.nodes ?? [];
  const node = all.at(-1);
  if (node === undefined) {
    throw new Error('no trace');
  }
  return traceWaitsForOf({ node, all });
};

const waiting = aStep({ key: 'c', step: '3', role: 'reviewer', state: 'accepted', at: 3_000 });

describe('traceWaitsForOf', () => {
  it('names the earlier step that still runs', () => {
    const running = aStep({ key: 'b', step: '2', role: 'tester', state: 'running', at: 2_000 });
    expect(lastWaitOf({ delegations: [aStep({ key: 'a', step: '1' }), running, waiting] })).toBe(
      'Waits for Tester',
    );
  });

  it('names no failed step that a later agent has fixed', () => {
    const failed = aStep({ key: 'a', step: '1', at: 1_000, verdict: 'not_ok', needs: 'a fix' });
    const fixer = aStep({ key: 'b', step: '2', at: 2_000 });
    expect(lastWaitOf({ delegations: [failed, waiting] })).toBe('Waits for Implementer');
    expect(lastWaitOf({ delegations: [failed, fixer, waiting] })).toBeNull();
  });

  it('says a step with no agent starts after the step before it, never a bare Waiting', () => {
    const steps = [
      { id: '1', title: 'Find why answers are lost' },
      { id: '2', title: 'Fix the API' },
      { id: '3', title: 'Fix the client' },
    ];
    const all =
      traceSegmentsOf({ view: aView({ artifacts: [aLeadPlanRow({ revision: 1, steps })] }) })[0]
        ?.model.nodes ?? [];
    const [first, , third] = all;
    if (first === undefined || third === undefined) {
      throw new Error('no trace');
    }
    expect(traceWaitsForOf({ node: first, all })).toBeNull();
    expect(traceWaitsForOf({ node: third, all })).toBe('Starts after step 2');
  });
});
