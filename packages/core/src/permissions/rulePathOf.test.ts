import { describe, expect, it } from 'vitest';
import { rulePathOf } from './rulePathOf';

describe('rulePathOf on Windows', () => {
  it.each([
    ['/work/ledger-core', '/work/ledger-core'],
    ['/work/ledger-core/', '/work/ledger-core/'],
    ['/work/a/../b/./c', '/work/b/c'],
    ['/work/a/..', '/work/'],
    ['/../..', '/'],
    ['/work/a\\b', '/work/a\\b'],
    ['/work/notes./a:b ', '/work/notes./a:b '],
    ['C:\\work\\ledger-core\\src', '/c/work/ledger-core/src'],
    ['c:/work/ledger-core/src', '/c/work/ledger-core/src'],
    ['C:\\work\\a\\..\\b', '/c/work/b'],
    ['C:\\..\\..\\work', '/c/work'],
    ['D:\\', '/d/'],
    ['\\\\?\\C:\\work\\ledger-core', '/c/work/ledger-core'],
  ])('writes %s the way a rule does', (path, expected) => {
    expect(rulePathOf({ path, isWindows: true })).toBe(expected);
  });

  it.each([
    [''],
    ['src'],
    ['C:'],
    ['C:src'],
    ['..\\ledger-core'],
    ['//harborline/share/ledger-core'],
    ['\\\\harborline\\share\\ledger-core'],
    ['\\\\?\\UNC\\harborline\\share'],
    ['\\\\.\\C:\\work'],
    ['C:\\work\\notes.md:stream'],
    ['C:\\work\\secret.\\a.md'],
    ['C:\\work\\secret \\a.md'],
    ['/c/work\\..\\secret'],
    ['/c/work/secret./a.md'],
    ['/c/work/secret /a.md'],
    ['/c/work/notes.md:stream'],
    ['C:\\work\\SECRET~1\\a.md'],
    ['/c/work/SECRET~1/a.md'],
  ])('answers nothing for %j, which names no plain place of this computer', (path) => {
    expect(rulePathOf({ path, isWindows: true })).toBeNull();
  });
});

describe('rulePathOf on a Mac and on Linux', () => {
  it.each(['/work/a/../b', '/c/work/secret./a.md', '//harborline/share', '/w', '/'])(
    'takes %s as it is written',
    (path) => {
      expect(rulePathOf({ path, isWindows: false })).toBe(path);
    },
  );

  it.each(['', 'src', '../src', 'C:\\work\\ledger-core', 'c:/work'])(
    'answers nothing for %j, which names no place there',
    (path) => {
      expect(rulePathOf({ path, isWindows: false })).toBeNull();
    },
  );
});
