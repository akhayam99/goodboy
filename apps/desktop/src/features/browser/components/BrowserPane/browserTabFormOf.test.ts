import { describe, expect, it } from 'vitest';
import {
  FIELD_ROOM_PX,
  ICON_TAB_PX,
  PILL_MIN_PX,
  TAB_GAP_PX,
  TITLE_TAB_MIN_PX,
  browserTabFormOf,
} from './browserTabFormOf';

const BASE = { pinCount: 0, tabCount: 4, groupCount: 0, isFieldShown: false } as const;

describe('browserTabFormOf', () => {
  it('shows titles when nothing was measured', () => {
    expect(browserTabFormOf({ ...BASE, widthPx: null })).toBe('titles');
  });

  it('shows titles while every tab and the address fit with a title', () => {
    const fits = 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX) + PILL_MIN_PX;

    expect(browserTabFormOf({ ...BASE, widthPx: fits })).toBe('titles');
    expect(browserTabFormOf({ ...BASE, widthPx: fits + 400 })).toBe('titles');
  });

  it('collapses every tab to its icon the moment a title no longer fits', () => {
    const fits = 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX) + PILL_MIN_PX;

    expect(browserTabFormOf({ ...BASE, widthPx: fits - 1 })).toBe('icons');
  });

  it('keeps icons while icons and the address fit', () => {
    const fits = 4 * (ICON_TAB_PX + TAB_GAP_PX) + PILL_MIN_PX;

    expect(browserTabFormOf({ ...BASE, widthPx: fits })).toBe('icons');
    expect(browserTabFormOf({ ...BASE, widthPx: fits - 1 })).toBe('scroll');
  });

  it('scrolls when even icons do not fit, never hides a tab', () => {
    expect(browserTabFormOf({ ...BASE, tabCount: 15, widthPx: 260 })).toBe('scroll');
    expect(browserTabFormOf({ ...BASE, tabCount: 15, widthPx: 1 })).toBe('scroll');
  });

  it('asks more room for the open field, so the tabs fall to icons first', () => {
    const widthPx = 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX) + PILL_MIN_PX;

    expect(browserTabFormOf({ ...BASE, widthPx })).toBe('titles');
    expect(browserTabFormOf({ ...BASE, widthPx, isFieldShown: true })).toBe('icons');
    const roomy = 4 * (ICON_TAB_PX + TAB_GAP_PX) + FIELD_ROOM_PX;
    expect(browserTabFormOf({ ...BASE, widthPx: roomy, isFieldShown: true })).toBe('icons');
    expect(browserTabFormOf({ ...BASE, widthPx: roomy - 1, isFieldShown: true })).toBe('scroll');
  });

  it('counts pins as icons in every form and a group as extra room', () => {
    const withPins = { ...BASE, pinCount: 2 };
    const iconsOnly = 2 * (ICON_TAB_PX + TAB_GAP_PX) + 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX);

    expect(browserTabFormOf({ ...withPins, widthPx: iconsOnly + PILL_MIN_PX })).toBe('titles');
    expect(browserTabFormOf({ ...withPins, groupCount: 1, widthPx: iconsOnly + PILL_MIN_PX })).toBe(
      'icons',
    );
  });

  it('settles on one tab, five tabs and fifteen tabs from 420px to 1400px', () => {
    const formsOf = (tabCount: number) =>
      [420, 560, 720, 1000, 1400].map((widthPx) =>
        browserTabFormOf({ ...BASE, tabCount, widthPx: widthPx - 260 }),
      );

    expect(formsOf(1)).toEqual(['scroll', 'titles', 'titles', 'titles', 'titles']);
    expect(formsOf(5)).toEqual(['scroll', 'scroll', 'icons', 'titles', 'titles']);
    expect(formsOf(15)).toEqual(['scroll', 'scroll', 'scroll', 'icons', 'icons']);
  });
});
