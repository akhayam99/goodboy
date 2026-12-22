import { describe, expect, it } from 'vitest';
import { isTurnReadOf } from './isTurnReadOf';

describe('isTurnReadOf', () => {
  it('is read when no agent is selected, the session itself is the turn', () => {
    expect(
      isTurnReadOf({ hasAgent: false, hasTurnState: false, hasRows: false, isLight: false }),
    ).toBe(true);
  });

  it('is not read while the agent rows of the session are not read', () => {
    expect(
      isTurnReadOf({ hasAgent: true, hasTurnState: false, hasRows: false, isLight: false }),
    ).toBe(false);
  });

  it('is not read from light rows, their status is not the turn', () => {
    expect(
      isTurnReadOf({ hasAgent: true, hasTurnState: false, hasRows: true, isLight: true }),
    ).toBe(false);
  });

  it('is read once the turn state is seeded, even beside light rows', () => {
    expect(isTurnReadOf({ hasAgent: true, hasTurnState: true, hasRows: true, isLight: true })).toBe(
      true,
    );
  });

  it('is read once the full rows are read, an agent that is not in them is the session itself', () => {
    expect(
      isTurnReadOf({ hasAgent: true, hasTurnState: false, hasRows: true, isLight: false }),
    ).toBe(true);
  });
});
