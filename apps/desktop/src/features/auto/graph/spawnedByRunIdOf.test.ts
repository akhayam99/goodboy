import { describe, expect, it } from 'vitest';
import { gDelegation } from '../testing/runGraphFixtures';
import { spawnedByRunIdOf } from './spawnedByRunIdOf';

describe('spawnedByRunIdOf', () => {
  it('reads the run that admitted the delegation', () => {
    const delegation = gDelegation({ key: 'a', at: 10, runId: 'run-1' });
    expect(spawnedByRunIdOf({ delegation })).toBe('run-1');
  });

  it('returns null for a delegation older than the field', () => {
    const delegation = gDelegation({ key: 'a', at: 10 });
    expect(spawnedByRunIdOf({ delegation })).toBeNull();
  });
});
