// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { raisedBaselinesOf } from './raisedBaselinesOf';

const LEDGER = 'apps/desktop/src/__tests__/regressions/file-lines.baseline.json';
const A = 'apps/desktop/src/a.ts';
const B = 'apps/desktop/src/b.ts';

const textsOf = (counts: Readonly<Record<string, number>>) => ({
  [LEDGER]: JSON.stringify(counts),
});

const raised = (
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>,
  exceptions: Parameters<typeof raisedBaselinesOf>[0]['exceptions'] = [],
) => raisedBaselinesOf({ before: textsOf(before), after: textsOf(after), exceptions });

describe('raisedBaselinesOf', () => {
  it('names the entry that went up and the ledger that holds it', () => {
    const [entry] = raised({ [A]: 3 }, { [A]: 4 });
    expect(entry?.path).toBe(LEDGER);
    expect(entry?.lines.join('\n')).toContain('a.ts: 4 (base 3)');
  });

  it('counts a new entry as a raise', () => {
    expect(raised({ [A]: 3 }, { [A]: 3, [B]: 1 })).toHaveLength(1);
  });

  it('lets a count fall, leave the list or move with its file', () => {
    expect(raised({ [A]: 3, [B]: 2 }, { [A]: 2 })).toEqual([]);
    expect(raised({ [A]: 3 }, { [B]: 3 })).toEqual([]);
  });

  it('lets the owner list a raise', () => {
    const exceptions = [{ rule: 'file-lines', file: A, count: 4 }];
    expect(raised({ [A]: 3 }, { [A]: 4 }, exceptions)).toEqual([]);
  });
});
