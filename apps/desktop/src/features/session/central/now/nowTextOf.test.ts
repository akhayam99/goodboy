// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { nowTextOf } from './nowTextOf';

describe('nowTextOf', () => {
  it('adds the project only when the phrase does not name it', () => {
    expect(
      nowTextOf({ row: { phrase: 'Running pnpm test in payments-api', place: 'payments-api' } }),
    ).toBe('Running pnpm test in payments-api');
    expect(nowTextOf({ row: { phrase: 'Editing state.ts', place: 'payments-api' } })).toBe(
      'Editing state.ts · payments-api',
    );
    expect(nowTextOf({ row: { phrase: 'Editing state.ts', place: null } })).toBe(
      'Editing state.ts',
    );
  });
});
