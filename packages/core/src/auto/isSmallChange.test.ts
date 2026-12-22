import { describe, expect, it } from 'vitest';
import { isSmallChange } from './isSmallChange';
import { writerResultOf } from './testing/writerResultOf';

describe('a small change', () => {
  it('holds for at most 2 files and 30 lines the writer changed itself', () => {
    expect(isSmallChange({ result: writerResultOf() })).toBe(true);
    expect(
      isSmallChange({
        result: writerResultOf({
          paths: ['src/retry/policy.ts', 'src/retry/policy.test.ts'],
          lines: 30,
        }),
      }),
    ).toBe(true);
  });

  it('never holds past 2 files, past 30 lines, or with no change at all', () => {
    expect(
      isSmallChange({ result: writerResultOf({ paths: ['a.ts', 'b.ts', 'c.ts'], lines: 6 }) }),
    ).toBe(false);
    expect(isSmallChange({ result: writerResultOf({ lines: 31 }) })).toBe(false);
    expect(isSmallChange({ result: writerResultOf({ paths: [], lines: 0 }) })).toBe(false);
  });

  it('never holds for files with no committed line, since the diff was not measured', () => {
    expect(isSmallChange({ result: writerResultOf({ lines: 0 }) })).toBe(false);
  });

  it('never holds when the size cannot be proved', () => {
    expect(isSmallChange({ result: writerResultOf({ lines: null }) })).toBe(false);
    expect(isSmallChange({ result: null })).toBe(false);
    expect(isSmallChange({ result: undefined })).toBe(false);
    expect(
      isSmallChange({
        result: writerResultOf({
          files: [
            { path: 'src/retry/policy.ts', ownership: 'attempt' },
            { path: 'src/other.ts', ownership: 'unattributed' },
          ],
        }),
      }),
    ).toBe(false);
  });

  it('does not count a file the tree already had changed', () => {
    expect(
      isSmallChange({
        result: writerResultOf({
          files: [
            { path: 'src/retry/policy.ts', ownership: 'attempt' },
            { path: 'a.ts', ownership: 'preexisting' },
            { path: 'b.ts', ownership: 'preexisting' },
          ],
        }),
      }),
    ).toBe(true);
  });

  it('never holds after a failed check, or a check the workflow asked for that did not run', () => {
    expect(
      isSmallChange({
        result: writerResultOf({
          checks: [{ name: 'typecheck', status: 'fail', source: 'harness' }],
          checksRun: { verdict: 'red', reason: null, commit: 'abc' },
        }),
      }),
    ).toBe(false);
    expect(
      isSmallChange({
        result: writerResultOf({
          checksRun: { verdict: 'not_checked', reason: 'timed_out', commit: 'abc' },
        }),
      }),
    ).toBe(false);
    expect(
      isSmallChange({
        result: writerResultOf({
          checks: [{ name: 'typecheck', status: 'pass', source: 'harness' }],
          checksRun: { verdict: 'green', reason: null, commit: 'abc' },
        }),
      }),
    ).toBe(true);
    expect(
      isSmallChange({
        result: writerResultOf({
          checksRun: { verdict: 'not_checked', reason: 'none_ticked', commit: 'abc' },
        }),
      }),
    ).toBe(true);
  });

  it('never holds when the writer moved the remote', () => {
    expect(
      isSmallChange({
        result: writerResultOf({
          remote: { status: 'moved', branch: 'ak/retry', before: 'a', after: 'b' },
        }),
      }),
    ).toBe(false);
  });
});
