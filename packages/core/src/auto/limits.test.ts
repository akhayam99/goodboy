import { describe, expect, it } from 'vitest';
import {
  AUTO_AUX_RESERVATION_USD,
  AUTO_DELIVERY_UNSIGNED_CHARS,
  AUTO_ENVELOPE_NEEDS_CHARS,
  AUTO_ENVELOPE_NOTE_CHARS,
  AUTO_ENVELOPE_NOTES_MAX,
  AUTO_GATES,
  AUTO_LEAD_EXCHANGE_CHARS,
  AUTO_LEAD_EXCHANGES,
  AUTO_LEDGER_CHAR_BUDGET,
  AUTO_LEDGER_MAX_ARTIFACTS,
  AUTO_MAX_RUNNING_CHILDREN,
  AUTO_RETURNS_WINDOW_MS,
  AUTO_SUBSTEPS_PER_PARENT,
  AUTO_TREE_DEPTH,
  AUTO_TREE_LIMITS,
  AUTO_TURN_CEILING_USD,
} from './limits';

describe('Auto limits', () => {
  it('ships delegation released, entry still behind the experiment switch', () => {
    expect(AUTO_GATES).toEqual({ isDelegationEnabled: true });
  });
  it('holds the guards that protect the user and no fixed count of agents, runs or turns', () => {
    expect(AUTO_TREE_LIMITS).toEqual({
      questionCyclesPerDelegation: 3,
      noProgressStreak: 3,
      returnsPerDelegation: 2,
      rebriefsPerTask: 3,
      returnsPerTreeWindow: 6,
    });
    expect(AUTO_RETURNS_WINDOW_MS).toBe(30 * 60_000);
  });

  it('keeps a Lead turn small: a short envelope and the last three exchanges', () => {
    expect(AUTO_ENVELOPE_NEEDS_CHARS).toBe(200);
    expect(AUTO_ENVELOPE_NOTES_MAX).toBe(3);
    expect(AUTO_ENVELOPE_NOTE_CHARS).toBe(120);
    expect(AUTO_DELIVERY_UNSIGNED_CHARS).toBe(1_200);
    expect(AUTO_LEAD_EXCHANGES).toBe(3);
    expect(AUTO_LEAD_EXCHANGE_CHARS).toBe(1_500);
  });

  it('runs four at once, one level deep', () => {
    expect(AUTO_MAX_RUNNING_CHILDREN).toBe(4);
    expect(AUTO_TREE_DEPTH).toBe(2);
    expect(AUTO_SUBSTEPS_PER_PARENT).toBe(2);
  });

  it('keeps the turn ceiling', () => {
    expect(AUTO_TURN_CEILING_USD).toBe(0.5);
  });
});

describe('registry constants', () => {
  it('keeps the ledger bounded', () => {
    expect(AUTO_LEDGER_MAX_ARTIFACTS).toBe(20);
    expect(AUTO_LEDGER_CHAR_BUDGET).toBe(3000);
    expect(AUTO_AUX_RESERVATION_USD).toBeGreaterThan(0);
    expect(AUTO_AUX_RESERVATION_USD).toBeLessThan(AUTO_TURN_CEILING_USD);
  });
});
