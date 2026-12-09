import { describe, expect, it } from 'vitest';
import { ICON_TAB_PX, TAB_GAP_PX, TITLE_TAB_MIN_PX, tabFormOf } from './tabFormOf';

const RESERVED = 160;
const BASE = { pinCount: 0, tabCount: 4, groupCount: 0, reservedPx: RESERVED } as const;

describe('tabFormOf', () => {
  it('shows titles when nothing was measured', () => {
    expect(tabFormOf({ ...BASE, widthPx: null })).toBe('titles');
  });

  it('shows titles while every tab fits with a title', () => {
    const fits = 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX) + RESERVED;

    expect(tabFormOf({ ...BASE, widthPx: fits })).toBe('titles');
    expect(tabFormOf({ ...BASE, widthPx: fits + 400 })).toBe('titles');
  });

  it('collapses every tab to its icon the moment a title no longer fits', () => {
    const fits = 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX) + RESERVED;

    expect(tabFormOf({ ...BASE, widthPx: fits - 1 })).toBe('icons');
  });

  it('keeps icons while the icons fit, then scrolls and never hides a tab', () => {
    const fits = 4 * (ICON_TAB_PX + TAB_GAP_PX) + RESERVED;

    expect(tabFormOf({ ...BASE, widthPx: fits })).toBe('icons');
    expect(tabFormOf({ ...BASE, widthPx: fits - 1 })).toBe('scroll');
    expect(tabFormOf({ ...BASE, tabCount: 15, widthPx: 1 })).toBe('scroll');
  });

  it('asks more room when the reserved part grows, so tabs fall to icons first', () => {
    const widthPx = 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX) + RESERVED;

    expect(tabFormOf({ ...BASE, widthPx })).toBe('titles');
    expect(tabFormOf({ ...BASE, widthPx, reservedPx: 288 })).toBe('icons');
  });

  it('counts pins as icons in every form and a group as extra room', () => {
    const withPins = { ...BASE, pinCount: 2 };
    const iconsOnly = 2 * (ICON_TAB_PX + TAB_GAP_PX) + 4 * (TITLE_TAB_MIN_PX + TAB_GAP_PX);

    expect(tabFormOf({ ...withPins, widthPx: iconsOnly + RESERVED })).toBe('titles');
    expect(tabFormOf({ ...withPins, groupCount: 1, widthPx: iconsOnly + RESERVED })).toBe('icons');
  });
});
