import { describe, expect, it } from 'vitest';
import { rulePathOf } from './rulePathOf';

describe('rulePathOf', () => {
  it.each([
    ['/work/ledger-core', '/work/ledger-core'],
    ['C:\\work\\ledger-core\\src', '/c/work/ledger-core/src'],
    ['c:/work/ledger-core/src', '/c/work/ledger-core/src'],
    ['D:\\', '/d/'],
    ['\\\\?\\C:\\work\\ledger-core', '/c/work/ledger-core'],
  ])('writes %s the way a rule does', (path, expected) => {
    expect(rulePathOf({ path })).toBe(expected);
  });

  it.each([
    [''],
    ['src'],
    ['C:'],
    ['C:src'],
    ['..\\ledger-core'],
    ['\\\\harborline\\share\\ledger-core'],
    ['\\\\?\\UNC\\harborline\\share'],
  ])('answers nothing for %j, which names no folder of this computer', (path) => {
    expect(rulePathOf({ path })).toBeNull();
  });
});
