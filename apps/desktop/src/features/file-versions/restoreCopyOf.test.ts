import { describe, expect, it } from 'vitest';
import { restoreCopyOf } from './restoreCopyOf';
import type { RestoreOutcome, RestoreTarget } from './useChangesRestore';

const target = (patch: Partial<RestoreTarget>): RestoreTarget => ({
  id: 'turn:run-1',
  scope: 'turn',
  runId: 'run-1',
  fileKey: null,
  subject: 'reply 3',
  turnNumber: 3,
  isNewFile: false,
  steps: [],
  ...patch,
});

const ask = (
  patch: Partial<RestoreTarget>,
  otherWriters: ReadonlyArray<string>,
): RestoreOutcome => ({
  kind: 'ask',
  target: target(patch),
  changedSince: ['pricing.md'],
  otherWriters,
});

describe('restoreCopyOf', () => {
  it('names the other agent in the question that already exists', () => {
    const copy = restoreCopyOf({ outcome: ask({}, ['Scout']) });

    expect(copy.title).toBe('pricing.md changed after reply 3.');
    expect(copy.body).toBe(
      'Scout wrote there after reply 3. Your current text is saved as a version before the reply goes back.',
    );
    expect(copy.confirm).toBe('Restore anyway');
  });

  it('names two agents with and, for a file as well as for a turn', () => {
    const copy = restoreCopyOf({
      outcome: ask({ scope: 'file', subject: 'pricing.md' }, ['Scout', 'Reviewer']),
    });

    expect(copy.body).toBe(
      'Scout and Reviewer wrote there after reply 3. Your current text is saved as a version before it goes back.',
    );
  });

  it('keeps the question as it was when nobody else wrote there', () => {
    expect(restoreCopyOf({ outcome: ask({}, []) }).body).toBe(
      'Your current text is saved as a version before the reply goes back.',
    );
  });

  const partial = (patch: Partial<RestoreTarget>, left: ReadonlyArray<string>) =>
    restoreCopyOf({
      outcome: { kind: 'partial', target: target(patch), restored: [], restoredCount: 2, left },
    });

  it('counts what went back and names the file that stayed, with its name as it is', () => {
    const copy = partial({}, ['faq.md']);

    expect(copy.title).toBe('Restored 2 of 3 files');
    expect(copy.body).toBe("faq.md wasn't touched: its folder is a link now.");
  });

  it('names two files and counts many', () => {
    expect(partial({}, ['docs/new.md', 'docs/plan.md']).body).toBe(
      "docs/new.md and docs/plan.md weren't touched: their folder is a link now.",
    );
    expect(partial({}, ['a.md', 'b.md', 'c.md', 'd.md', 'e.md']).body).toBe(
      "a.md, b.md and 3 more files weren't touched: their folder is a link now.",
    );
  });

  it('says it about an undo too', () => {
    expect(partial({ scope: 'undo' }, ['faq.md']).title).toBe('Undid the restore of 2 of 3 files');
  });

  it('says that the restore failed when no file went back', () => {
    const copy = restoreCopyOf({ outcome: { kind: 'left', target: target({}), left: ['faq.md'] } });

    expect(copy.title).toBe("Couldn't restore reply 3");
    expect(copy.body).toBe("faq.md wasn't touched: its folder is a link now.");
  });
});
