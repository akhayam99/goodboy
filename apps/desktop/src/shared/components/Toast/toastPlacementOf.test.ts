import { describe, expect, it } from 'vitest';
import { toastPlacementOf, type ToastRect } from './toastPlacementOf';

const STACK = { bottom: 16, stackHeight: 100, cardHeight: 100 };

const WINDOW = { viewportWidth: 1280, viewportHeight: 800, ...STACK };

const view = (rect: ToastRect): ToastRect => rect;

describe('toastPlacementOf', () => {
  it('sits in the corner with no native view', () => {
    expect(toastPlacementOf({ ...WINDOW, views: [] })).toEqual({ kind: 'corner' });
  });

  it('keeps left of a side pane view when the whole card fits there', () => {
    const pane = view({ left: 780, right: 1280, top: 96, bottom: 800 });
    expect(toastPlacementOf({ ...WINDOW, views: [pane] })).toEqual({ kind: 'left', right: 516 });
  });

  it('goes to the top right, above the view, when the full page leaves no room beside it', () => {
    const page = view({ left: 64, right: 1212, top: 140, bottom: 800 });
    expect(toastPlacementOf({ ...WINDOW, views: [page] })).toEqual({
      kind: 'top',
      maxCards: 1,
      isCondensed: false,
    });
  });

  it('shows as many full cards as fit above the view', () => {
    const page = view({ left: 64, right: 1212, top: 260, bottom: 800 });
    expect(toastPlacementOf({ ...WINDOW, views: [page] })).toEqual({
      kind: 'top',
      maxCards: 2,
      isCondensed: false,
    });
  });

  it('shows one condensed card when only that fits above the view', () => {
    const page = view({ left: 64, right: 1212, top: 96, bottom: 800 });
    expect(toastPlacementOf({ ...WINDOW, views: [page] })).toEqual({
      kind: 'top',
      maxCards: 1,
      isCondensed: true,
    });
  });

  it('stays in the corner for a view shorter than the window', () => {
    const page = view({ left: 64, right: 1212, top: 96, bottom: 500 });
    expect(toastPlacementOf({ ...WINDOW, views: [page] })).toEqual({ kind: 'corner' });
  });

  it('uses the cover of the view in a very small window', () => {
    const page = view({ left: 0, right: 420, top: 40, bottom: 300 });
    expect(
      toastPlacementOf({ ...STACK, viewportWidth: 420, viewportHeight: 300, views: [page] }),
    ).toEqual({
      kind: 'cover',
    });
  });

  it('moves beside a view that only a taller stack or a raised one reaches', () => {
    const pane = view({ left: 780, right: 1280, top: 96, bottom: 600 });
    expect(toastPlacementOf({ ...WINDOW, views: [pane] }).kind).toBe('corner');
    expect(toastPlacementOf({ ...WINDOW, stackHeight: 316, views: [pane] }).kind).toBe('left');
    expect(toastPlacementOf({ ...WINDOW, bottom: 140, views: [pane] }).kind).toBe('left');
  });

  it('counts the cards above the view by their real height', () => {
    const page = view({ left: 64, right: 1212, top: 260, bottom: 800 });
    expect(toastPlacementOf({ ...WINDOW, cardHeight: 140, views: [page] })).toEqual({
      kind: 'top',
      maxCards: 1,
      isCondensed: false,
    });
  });
});
