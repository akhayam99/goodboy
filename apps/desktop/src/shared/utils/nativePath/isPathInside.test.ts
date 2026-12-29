import { describe, expect, it } from 'vitest';
import { isPathInside } from './isPathInside';

describe('isPathInside', () => {
  it('matches a unix folder and its children by exact case', () => {
    const root = '/repos/ledger-core';
    expect(isPathInside({ path: root, root })).toBe(true);
    expect(isPathInside({ path: `${root}/src/main.rs`, root })).toBe(true);
    expect(isPathInside({ path: `${root}/src/main.rs`, root: `${root}/` })).toBe(true);
    expect(isPathInside({ path: '/repos/ledger-core-two/x', root })).toBe(false);
    expect(isPathInside({ path: '/repos/Ledger-Core/x', root })).toBe(false);
  });

  it('matches a windows folder without case and with either separator', () => {
    const root = 'C:\\Repos\\Ledger-Core';
    expect(isPathInside({ path: 'c:/repos/ledger-core/src/main.rs', root })).toBe(true);
    expect(isPathInside({ path: 'C:\\Repos\\Ledger-Core\\', root })).toBe(true);
    expect(isPathInside({ path: '\\\\?\\C:\\Repos\\Ledger-Core\\x', root })).toBe(true);
    expect(isPathInside({ path: 'C:\\Repos\\Ledger-Core-Two\\x', root })).toBe(false);
    expect(isPathInside({ path: 'D:\\Repos\\Ledger-Core\\x', root })).toBe(false);
  });
});
