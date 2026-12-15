import { describe, expect, it } from 'vitest';
import { scopeNamesOf } from './scopeNamesOf';

describe('scopeNamesOf', () => {
  it('keeps the last segment of a branch and names the whole place in full', () => {
    expect(
      scopeNamesOf({
        label: {
          project: 'payments-api',
          place: 'ak/feat/ledger-rounding-fix',
          folder: 'gb-7k2q9x',
          isMono: true,
        },
      }),
    ).toEqual({
      compact: 'ledger-rounding-fix',
      full: 'payments-api · ak/feat/ledger-rounding-fix · gb-7k2q9x',
    });
  });

  it('keeps a plain place as it is', () => {
    expect(
      scopeNamesOf({
        label: { project: null, place: 'Workspace folder', folder: 'harborline', isMono: false },
      }),
    ).toEqual({ compact: 'Workspace folder', full: 'Workspace folder · harborline' });
  });

  it('falls back to the whole branch when it ends with a slash', () => {
    expect(
      scopeNamesOf({ label: { project: null, place: 'ak/', folder: null, isMono: true } }).compact,
    ).toBe('ak/');
  });
});
