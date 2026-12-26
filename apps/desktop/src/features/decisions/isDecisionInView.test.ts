import { describe, expect, it } from 'vitest';
import { isDecisionInView } from './isDecisionInView';

const VIEW = { top: 100, bottom: 700 };

describe('isDecisionInView', () => {
  it('is in view when the whole card shows, a few pixels aside', () => {
    expect(isDecisionInView({ card: { top: 300, bottom: 500 }, view: VIEW })).toBe(true);
    expect(isDecisionInView({ card: { top: 60, bottom: 300 }, view: VIEW })).toBe(true);
    expect(isDecisionInView({ card: { top: 500, bottom: 712 }, view: VIEW })).toBe(true);
  });

  it('is out of view once its question or its buttons are gone', () => {
    expect(isDecisionInView({ card: { top: 40, bottom: 240 }, view: VIEW })).toBe(false);
    expect(isDecisionInView({ card: { top: 560, bottom: 730 }, view: VIEW })).toBe(false);
  });

  it('counts a card taller than the view as in view while its buttons show', () => {
    expect(isDecisionInView({ card: { top: -200, bottom: 690 }, view: VIEW })).toBe(true);
    expect(isDecisionInView({ card: { top: 100, bottom: 990 }, view: VIEW })).toBe(false);
    expect(isDecisionInView({ card: { top: -700, bottom: 150 }, view: VIEW })).toBe(false);
  });
});
