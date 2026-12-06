import { describe, expect, it } from 'vitest';
import { startLevelOf } from './startLevelOf';

describe('the initiative a phone start hands the Mac', () => {
  it('keeps the chosen level for a Lead start and for a Lead start with a plan', () => {
    expect(startLevelOf({ startKind: 'lead', level: 2 })).toBe(2);
    expect(startLevelOf({ startKind: 'leadPlan', level: 2 })).toBe(2);
  });

  it('leaves the level out for a single agent', () => {
    expect(startLevelOf({ startKind: 'agentScout', level: 2 })).toBeNull();
  });
});
