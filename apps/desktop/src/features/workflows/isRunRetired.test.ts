import { describe, expect, it } from 'vitest';
import { isRunRetired } from './isRunRetired';

describe('isRunRetired', () => {
  it('is true for a retired stop', () => {
    const run = { orchestrationStop: { kind: 'retired' as const, message: 'Older run' } };

    expect(isRunRetired({ run })).toBe(true);
  });

  it('is false for a closed stop, no stop and no run', () => {
    const closed = { orchestrationStop: { kind: 'closed' as const, message: 'Closed by you' } };

    expect(isRunRetired({ run: closed })).toBe(false);
    expect(isRunRetired({ run: {} })).toBe(false);
    expect(isRunRetired({ run: null })).toBe(false);
  });
});
