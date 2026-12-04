import { describe, expect, it } from 'vitest';
import { keepLockedHeadings } from './keepLockedHeadings';
import { leadSummaryOf } from './leadSummaryOf';
import { lockedHeadingsOf } from './lockedHeadingsOf';

const summary = ({ constraints, failed }: { constraints: string; failed: string }): string =>
  leadSummaryOf({ constraints, failed });

describe('lockedHeadingsOf', () => {
  it('locks only the heading you changed, so the other keeps updating', () => {
    const before = summary({ constraints: '- no ledger-core', failed: '- retry: doubled' });
    const edited = summary({
      constraints: '- no ledger-core\n- no notify-relay',
      failed: '- retry: doubled',
    });

    expect(
      lockedHeadingsOf({ current: edited, history: [{ value: before, author: 'user' }] }),
    ).toEqual(['Constraints']);
  });

  it('keeps the lock after a pass that left your section alone', () => {
    const v0 = summary({ constraints: '- a', failed: '- x' });
    const v1 = summary({ constraints: '- a\n- mine', failed: '- x' });
    const v2 = summary({ constraints: '- a\n- mine', failed: '- x\n- y' });

    expect(
      lockedHeadingsOf({
        current: v2,
        history: [
          { value: v1, author: 'summarizer' },
          { value: v0, author: 'user' },
        ],
      }),
    ).toEqual(['Constraints']);
  });

  it('locks nothing when the summarizer wrote every change', () => {
    const v0 = summary({ constraints: '- a', failed: '- x' });
    const v1 = summary({ constraints: '- a', failed: '- x\n- y' });

    expect(
      lockedHeadingsOf({ current: v1, history: [{ value: v0, author: 'summarizer' }] }),
    ).toEqual([]);
  });
});

describe('keepLockedHeadings', () => {
  it('keeps your section verbatim and takes the other from the pass', () => {
    const current = summary({ constraints: '- mine', failed: '- old' });
    const next = summary({ constraints: '- rewritten', failed: '- new lesson' });

    expect(keepLockedHeadings({ next, current, headings: ['Constraints'] })).toBe(
      summary({ constraints: '- mine', failed: '- new lesson' }),
    );
  });
});
