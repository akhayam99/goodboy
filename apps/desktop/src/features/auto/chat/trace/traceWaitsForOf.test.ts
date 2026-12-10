// @vitest-environment node
import type { AutoDelegation } from '@goodboy/db';
import { describe, expect, it } from 'vitest';
import { aView } from '../../testing/autoViewFixtures';
import { aStep } from '../../testing/traceFixtures';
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
});
