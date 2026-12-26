// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import type { OverviewSection } from './overviewSections';
import { sectionHoldOf } from './sectionHoldOf';

type OverParams = {
  readonly section: OverviewSection;
};

const over = ({ section }: OverParams): Element => {
  const node = document.createElement('section');
  node.setAttribute('data-overview-section', section);
  return node;
};

describe('sectionHoldOf', () => {
  it('freezes what is above the pointer and leaves free what is below it', () => {
    const hold = { isPressed: false, over: over({ section: 'next' }) };

    expect(sectionHoldOf({ hold, section: 'needs-you' })).toBe('frozen');
    expect(sectionHoldOf({ hold, section: 'now' })).toBe('frozen');
    expect(sectionHoldOf({ hold, section: 'next' })).toBe('own');
    expect(sectionHoldOf({ hold, section: 'branches' })).toBe('free');
  });

  it('is free with no pointer on the page', () => {
    expect(sectionHoldOf({ hold: { isPressed: false, over: null }, section: 'next' })).toBe('free');
  });

  it('freezes every section right after a press, also when the pressed one is gone', () => {
    const hold = { isPressed: true, over: null };

    expect(sectionHoldOf({ hold, section: 'needs-you' })).toBe('frozen');
    expect(sectionHoldOf({ hold, section: 'activity' })).toBe('frozen');
  });
});
