import { describe, expect, it } from 'vitest';
import { childPathOf } from './childPathOf';
import { commonFolderOf } from './commonFolderOf';
import { folderNameOf } from './folderNameOf';
import { isDiskRoot } from './isDiskRoot';
import { isSamePlace } from './isSamePlace';
import { parentFolderOf } from './parentFolderOf';
import { relativePathOf } from './relativePathOf';

describe('isSamePlace', () => {
  it('compares places and not text on windows', () => {
    const path = 'C:\\Work\\a';
    expect(isSamePlace({ path, other: 'c:/work/A/' })).toBe(true);
    expect(isSamePlace({ path, other: '\\\\?\\C:\\Work\\a' })).toBe(true);
    expect(isSamePlace({ path: 'C:\\Work', other: 'C:\\Work-secret' })).toBe(false);
  });

  it('keeps the case of a unix folder', () => {
    expect(isSamePlace({ path: '/work/a', other: '/work/a/' })).toBe(true);
    expect(isSamePlace({ path: '/work/a', other: '/work/A' })).toBe(false);
  });
});

describe('folderNameOf', () => {
  it.each([
    ['C:\\Users\\Rowan Vale\\ledger-core', 'ledger-core'],
    ['C:\\work\\ledger-core\\', 'ledger-core'],
    ['C:/work/ledger-core', 'ledger-core'],
    ['\\\\?\\C:\\work\\ledger-core', 'ledger-core'],
    ['/work/ledger-core', 'ledger-core'],
    ['/work/ledger-core/', 'ledger-core'],
    ['/', '/'],
  ])('names %s', (path, name) => {
    expect(folderNameOf({ path })).toBe(name);
  });
});

describe('relativePathOf', () => {
  it('reads a windows file from its folder whatever the case or separator', () => {
    const root = 'C:\\Work\\Ledger-Core';
    expect(relativePathOf({ path: 'c:/work/ledger-core/src/main.rs', root })).toBe('src/main.rs');
    expect(relativePathOf({ path: root, root })).toBe('');
    expect(relativePathOf({ path: 'C:\\Work\\Ledger-Core-Two\\a.rs', root })).toBeNull();
  });

  it('reads a unix file from its folder', () => {
    expect(relativePathOf({ path: '/work/a/src/b.ts', root: '/work/a' })).toBe('src/b.ts');
    expect(relativePathOf({ path: '/work/ab', root: '/work/a' })).toBeNull();
  });
});

describe('parentFolderOf', () => {
  it.each([
    ['C:\\work\\harborline\\ledger-core', 'C:\\work\\harborline'],
    ['C:/work/harborline/', 'C:\\work'],
    ['C:\\work', null],
    ['C:\\', null],
    ['/work/harborline/ledger-core', '/work/harborline'],
    ['/work', null],
    ['/', null],
  ])('finds the folder above %s', (path, parent) => {
    expect(parentFolderOf({ path })).toBe(parent);
  });
});

describe('commonFolderOf', () => {
  it('finds the folder windows projects share, never a whole disk', () => {
    expect(
      commonFolderOf({ paths: ['C:\\Work\\harborline\\ledger-core', 'c:/work/harborline/web'] }),
    ).toBe('C:\\Work\\harborline');
    expect(
      commonFolderOf({ paths: ['C:\\work\\ledger-core', 'D:\\work\\ledger-core'] }),
    ).toBeNull();
    expect(commonFolderOf({ paths: ['C:\\ledger-core', 'C:\\notify-relay'] })).toBeNull();
  });

  it('finds the folder unix projects share', () => {
    expect(commonFolderOf({ paths: ['/work/a/x', '/work/a/y', '/work/b'] })).toBe('/work');
    expect(commonFolderOf({ paths: ['/work/a', '/data/b'] })).toBeNull();
    expect(commonFolderOf({ paths: [] })).toBeNull();
  });
});

describe('childPathOf', () => {
  it.each([
    ['C:\\work', 'src/a.ts', 'C:\\work\\src\\a.ts'],
    ['C:\\', 'src/a.ts', 'C:\\src\\a.ts'],
    ['C:/work/', 'src/a.ts', 'C:/work/src/a.ts'],
    ['/work', 'src/a.ts', '/work/src/a.ts'],
    ['/work/', 'src/a.ts', '/work/src/a.ts'],
    ['/', 'src/a.ts', '/src/a.ts'],
  ])('opens a file of %s', (folder, relPath, path) => {
    expect(childPathOf({ folder, relPath })).toBe(path);
  });
});

describe('isDiskRoot', () => {
  it.each(['/', 'C:\\', 'c:/', '\\\\?\\C:\\'])('takes %s as a whole disk', (path) => {
    expect(isDiskRoot({ path })).toBe(true);
  });

  it.each(['/work', 'C:\\work'])('takes %s as a folder', (path) => {
    expect(isDiskRoot({ path })).toBe(false);
  });
});
