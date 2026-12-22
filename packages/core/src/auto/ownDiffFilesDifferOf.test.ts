import { describe, expect, it } from 'vitest';
import { ownDiffFilesDifferOf } from './ownDiffFilesDifferOf';

const patchOf = (sections: ReadonlyArray<string>): string => sections.join('\n');

const sectionOf = (path: string, hunk: string, body: ReadonlyArray<string>): string =>
  [
    `diff --git a/${path} b/${path}`,
    'index 1111111..2222222 100644',
    `--- a/${path}`,
    `+++ b/${path}`,
    hunk,
    ...body,
  ].join('\n');

describe('ownDiffFilesDifferOf', () => {
  it('counts nothing when the same changes sit on shifted lines and new context', () => {
    const before = patchOf([
      sectionOf('src/export.ts', '@@ -10,3 +10,4 @@', [
        ' const a = 1;',
        '+export const csv = 1;',
        ' const b = 2;',
      ]),
    ]);
    const after = patchOf([
      sectionOf('src/export.ts', '@@ -42,3 +42,4 @@', [
        ' const x = 9;',
        '+export const csv = 1;',
        ' const y = 8;',
      ]),
    ]);

    expect(ownDiffFilesDifferOf({ before, after })).toBe(0);
  });

  it('counts a file whose own lines changed', () => {
    const before = patchOf([
      sectionOf('src/export.ts', '@@ -1 +1,2 @@', [' a', '+export const csv = 1;']),
    ]);
    const after = patchOf([
      sectionOf('src/export.ts', '@@ -1 +1,2 @@', [' a', '+export const csv = 2;']),
    ]);

    expect(ownDiffFilesDifferOf({ before, after })).toBe(1);
  });

  it('counts a file that only one side changes', () => {
    const before = patchOf([sectionOf('src/export.ts', '@@ -1 +1,2 @@', [' a', '+x'])]);
    const after = patchOf([
      sectionOf('src/export.ts', '@@ -1 +1,2 @@', [' a', '+x']),
      sectionOf('pnpm-lock.yaml', '@@ -1 +1,2 @@', [' a', '+y']),
    ]);

    expect(ownDiffFilesDifferOf({ before, after })).toBe(1);
  });

  it('counts nothing for two empty diffs', () => {
    expect(ownDiffFilesDifferOf({ before: '', after: '' })).toBe(0);
  });
});
