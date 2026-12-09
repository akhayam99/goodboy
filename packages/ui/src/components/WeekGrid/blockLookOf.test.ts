import { describe, expect, it } from 'vitest';
import { blockLookOf } from './blockLookOf';

const COLOR = 'var(--color-identity-2)';

describe('blockLookOf', () => {
  it('tints a synced event with the calendar color and a full bar', () => {
    const look = blockLookOf({ phase: 'future', reply: 'accepted', color: COLOR });

    expect(look.background).toContain('var(--cal-tint)');
    expect(look.background).toContain(COLOR);
    expect(look.barColor).toBe(COLOR);
    expect(look.barOpacity).toBe(1);
    expect(look.isStruck).toBe(false);
  });

  it('turns the past down to a lighter tint and a half bar without any opacity on the block', () => {
    const look = blockLookOf({ phase: 'past', reply: 'accepted', color: COLOR });

    expect(look.background).toContain('var(--cal-tint-past)');
    expect(look.barOpacity).toBeLessThan(1);
    expect(look.className).toContain('text-muted-foreground');
    expect(look.className).not.toContain('opacity-');
  });

  it('draws a provisional event with diagonal stripes, an outline and a full bar', () => {
    const maybe = blockLookOf({ phase: 'future', reply: 'maybe', color: COLOR });
    const waiting = blockLookOf({ phase: 'future', reply: 'waiting', color: COLOR });

    expect(maybe.backgroundImage).toContain('repeating-linear-gradient');
    expect(waiting.backgroundImage).toContain('repeating-linear-gradient');
    expect(maybe.className).toContain('outline');
    expect(maybe.barOpacity).toBe(1);
  });

  it('strikes a declined or cancelled event, with no fill', () => {
    for (const reply of ['declined', 'cancelled'] as const) {
      const look = blockLookOf({ phase: 'future', reply, color: COLOR });

      expect(look.isStruck).toBe(true);
      expect(look.background).toBe('transparent');
    }
  });

  it('colors a live call with primary and a call about to start with warning', () => {
    expect(blockLookOf({ phase: 'live', reply: 'accepted', color: COLOR }).barColor).toBe(
      'var(--color-primary)',
    );
    expect(blockLookOf({ phase: 'soon', reply: 'accepted', color: COLOR }).barColor).toBe(
      'var(--color-warning)',
    );
  });
});
