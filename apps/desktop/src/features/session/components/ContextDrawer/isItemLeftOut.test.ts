// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isItemLeftOut } from './isItemLeftOut';

describe('isItemLeftOut', () => {
  it('keeps a file that was sent when a longer name was left out', () => {
    const leftOut = ['- src/widget.tsx'];

    expect(isItemLeftOut({ item: 'src/widget.ts', leftOut })).toBe(false);
    expect(isItemLeftOut({ item: 'src/widget.tsx', leftOut })).toBe(true);
  });

  it('reads the first line of a bullet with lines under it', () => {
    const leftOut = ['- The check is live in payments-api', '  - behind the idempotency column'];

    expect(isItemLeftOut({ item: 'The check is live in payments-api\n- behind it', leftOut })).toBe(
      true,
    );
  });

  it('finds one sentence of a line of prose, and a question of two sentences whole', () => {
    const prose = ['The check is live. The backfill stays read only.'];
    const question = 'Keep the old rows? They are read once a month.';

    expect(isItemLeftOut({ item: 'The backfill stays read only.', leftOut: prose })).toBe(true);
    expect(isItemLeftOut({ item: 'The backfill', leftOut: prose })).toBe(false);
    expect(isItemLeftOut({ item: question, leftOut: [question] })).toBe(true);
  });
});
