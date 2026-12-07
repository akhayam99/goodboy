import { describe, expect, it } from 'vitest';
import { isSamePath } from './isSamePath';

describe('isSamePath', () => {
  it('compares unix paths exactly', () => {
    expect(isSamePath({ left: '/repos/ledger-core', right: '/repos/ledger-core' })).toBe(true);
    expect(isSamePath({ left: '/repos/ledger-core', right: '/repos/Ledger-Core' })).toBe(false);
    expect(isSamePath({ left: '/repos/ledger-core/', right: '/repos/ledger-core' })).toBe(false);
  });

  it('compares windows paths without case, separator or trailing separator', () => {
    expect(isSamePath({ left: 'C:\\Repos\\Ledger-Core', right: 'c:/repos/ledger-core/' })).toBe(
      true,
    );
    expect(isSamePath({ left: '\\\\?\\C:\\Repos\\Acme', right: 'C:\\Repos\\Acme' })).toBe(true);
    expect(
      isSamePath({ left: '\\\\?\\UNC\\harborline\\share', right: '\\\\Harborline\\Share' }),
    ).toBe(true);
    expect(isSamePath({ left: 'C:\\Repos\\Acme', right: 'C:\\Repos\\Acme2' })).toBe(false);
  });
});
