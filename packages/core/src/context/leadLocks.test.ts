import { describe, expect, it } from 'vitest';
import { keepLockedHeadings } from './keepLockedHeadings';
import { leadSummaryOf } from './leadSummaryOf';
import { lockedHeadingsOf } from './lockedHeadingsOf';
import { lockedHeadingsOfSlot } from './lockedHeadingsOfSlot';
import { withLockedHeading } from './withLockedHeading';

type SummaryParams = Readonly<{
  constraints: string;
  failed: string;
}>;

const summary = ({ constraints, failed }: SummaryParams): string =>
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

describe('the stored lock', () => {
  it('reads the headings named in the slot and ignores anything else', () => {
    expect(lockedHeadingsOfSlot({ value: 'Failed, Nothing' })).toEqual(['Failed']);
    expect(lockedHeadingsOfSlot({ value: '' })).toEqual([]);
  });

  it('adds a heading once', () => {
    expect(withLockedHeading({ value: 'Constraints', heading: 'Failed' })).toBe(
      'Constraints,Failed',
    );
    expect(withLockedHeading({ value: 'Constraints', heading: 'Constraints' })).toBe('Constraints');
  });
});

describe('a stored lock', () => {
  it('keeps Constraints yours through 13 passes that only change What failed', () => {
    const mine = summary({ constraints: '- mine', failed: '- 0' });
    const headings = lockedHeadingsOfSlot({
      value: withLockedHeading({ value: '', heading: 'Constraints' }),
    });
    const final = Array.from({ length: 13 }, (_, index) => index + 1).reduce(
      (current, pass) =>
        keepLockedHeadings({
          current,
          headings,
          next: summary({ constraints: '- rewritten', failed: `- ${pass}` }),
        }),
      mine,
    );

    expect(final).toBe(summary({ constraints: '- mine', failed: '- 13' }));
  });
});
