// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { SPLIT_DRAG_ATTRIBUTE } from '@goodboy/ui';
import { createOverlayWatch } from './createOverlayWatch';

type Rect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

type RectParams = {
  readonly element: Element;
  readonly rect: Rect;
};

type ElementParams = {
  readonly rect: Rect;
};

const VIEW_RECT = { x: 480, y: 96, width: 640, height: 720 };

const giveRect = ({ element, rect }: RectParams): void => {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => new DOMRect(rect.x, rect.y, rect.width, rect.height),
  });
};

const placedView = (): HTMLElement => {
  const view = document.createElement('div');
  view.setAttribute('data-browser-view', '');
  giveRect({ element: view, rect: VIEW_RECT });
  document.body.append(view);
  return view;
};

const roleless = ({ rect }: ElementParams): HTMLElement => {
  const wrapper = document.createElement('div');
  wrapper.setAttribute('data-dropdown-portal', '');
  giveRect({ element: wrapper, rect: { x: 0, y: 400, width: 1440, height: 0 } });
  const popover = document.createElement('div');
  giveRect({ element: popover, rect });
  wrapper.append(popover);
  document.body.append(wrapper);
  return wrapper;
};

const coversView = (): boolean => {
  const view = placedView();
  const watch = createOverlayWatch();
  const isCovered = watch.covers({ view, rect: view.getBoundingClientRect() });
  watch.stop();
  return isCovered;
};

afterEach(() => {
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
  document.body.replaceChildren();
});

describe('createOverlayWatch', () => {
  it('measures a roleless popover, not its zero height portal wrapper', () => {
    roleless({ rect: { x: 900, y: 120, width: 240, height: 200 } });

    expect(coversView()).toBe(true);
  });

  it('ignores a zero height portal wrapper that crosses the view', () => {
    roleless({ rect: { x: 8, y: 600, width: 240, height: 200 } });

    expect(coversView()).toBe(false);
  });

  it('counts a tooltip over the view', () => {
    const tooltip = document.createElement('span');
    tooltip.setAttribute('role', 'tooltip');
    giveRect({ element: tooltip, rect: { x: 500, y: 80, width: 120, height: 28 } });
    document.body.append(tooltip);

    expect(coversView()).toBe(true);
  });

  it('hides a view under a page, and keeps a docked view that floats over the page', () => {
    const sheet = document.createElement('div');
    const slot = document.createElement('div');
    slot.setAttribute('data-studio-slot', 'content');
    giveRect({ element: slot, rect: { x: 0, y: 40, width: 1440, height: 860 } });
    const under = document.createElement('div');
    giveRect({ element: under, rect: VIEW_RECT });
    sheet.append(under, slot);
    const docked = placedView();
    document.body.prepend(sheet);
    const watch = createOverlayWatch();

    expect(watch.covers({ view: under, rect: under.getBoundingClientRect() })).toBe(true);
    expect(watch.covers({ view: docked, rect: docked.getBoundingClientRect() })).toBe(false);
    watch.stop();
  });

  it('hides a page Browser under a floating dock, and keeps the Browser docked inside it', () => {
    const column = document.createElement('div');
    const main = document.createElement('div');
    main.setAttribute('data-drawer-main', '');
    const page = document.createElement('div');
    giveRect({ element: page, rect: VIEW_RECT });
    main.append(page);
    const dock = document.createElement('div');
    dock.setAttribute('data-panel-over-page', '');
    giveRect({ element: dock, rect: { x: 900, y: 40, width: 496, height: 820 } });
    const docked = document.createElement('div');
    giveRect({ element: docked, rect: { x: 904, y: 96, width: 480, height: 720 } });
    dock.append(docked);
    column.append(main, dock);
    document.body.append(column);
    const watch = createOverlayWatch();

    expect(watch.coverOf({ view: page, rect: page.getBoundingClientRect() })).toBe('page');
    expect(watch.coverOf({ view: docked, rect: docked.getBoundingClientRect() })).toBeNull();
    watch.stop();
  });

  it('hides a page Browser under a detail floating beside a pushing dock, and uncovers it once docked', () => {
    const main = document.createElement('div');
    main.setAttribute('data-drawer-main', '');
    const page = document.createElement('div');
    giveRect({ element: page, rect: VIEW_RECT });
    main.append(page);
    const detail = document.createElement('div');
    detail.setAttribute('data-panel-over-page', '');
    giveRect({ element: detail, rect: { x: 700, y: 52, width: 400, height: 796 } });
    const dock = document.createElement('div');
    giveRect({ element: dock, rect: { x: 1124, y: 40, width: 400, height: 820 } });
    const docked = document.createElement('div');
    giveRect({ element: docked, rect: { x: 1128, y: 96, width: 380, height: 720 } });
    dock.append(docked);
    document.body.append(main, detail, dock);
    const watch = createOverlayWatch();

    expect(watch.coverOf({ view: page, rect: page.getBoundingClientRect() })).toBe('page');
    expect(watch.coverOf({ view: docked, rect: docked.getBoundingClientRect() })).toBeNull();
    detail.removeAttribute('data-panel-over-page');
    expect(watch.coverOf({ view: page, rect: page.getBoundingClientRect() })).toBeNull();
    watch.stop();
  });

  it('hides a page Browser under a list rail open over the page', () => {
    const rail = document.createElement('aside');
    rail.setAttribute('data-rail-over-page', '');
    giveRect({ element: rail, rect: { x: 44, y: 40, width: 540, height: 820 } });
    document.body.append(rail);
    const view = placedView();
    const watch = createOverlayWatch();

    expect(watch.coverOf({ view, rect: view.getBoundingClientRect() })).toBe('page');
    watch.stop();
  });

  it('names the reason per overlay kind', () => {
    const reasons = [
      { role: 'menu', reason: 'menu' },
      { role: 'dialog', reason: 'dialog' },
      { role: 'alertdialog', reason: 'dialog' },
      { role: 'tooltip', reason: 'tooltip' },
    ];
    for (const { role, reason } of reasons) {
      document.body.replaceChildren();
      const overlay = document.createElement('div');
      overlay.setAttribute('role', role);
      giveRect({ element: overlay, rect: { x: 500, y: 80, width: 200, height: 120 } });
      document.body.append(overlay);
      const view = placedView();
      const watch = createOverlayWatch();

      expect(watch.coverOf({ view, rect: view.getBoundingClientRect() })).toBe(reason);
      watch.stop();
    }
  });

  it('names a studio page as the reason, and none when nothing covers', () => {
    const slot = document.createElement('div');
    slot.setAttribute('data-studio-slot', 'content');
    giveRect({ element: slot, rect: { x: 0, y: 40, width: 1440, height: 860 } });
    const under = document.createElement('div');
    giveRect({ element: under, rect: VIEW_RECT });
    document.body.prepend(under);
    document.body.append(slot);
    const watch = createOverlayWatch();

    expect(watch.coverOf({ view: under, rect: under.getBoundingClientRect() })).toBe('page');
    watch.stop();
    slot.remove();
    const clear = createOverlayWatch();

    expect(clear.coverOf({ view: under, rect: under.getBoundingClientRect() })).toBeNull();
    clear.stop();
  });

  it('covers the view while a split handle drags, and uncovers it on release', () => {
    const view = placedView();
    const watch = createOverlayWatch();

    document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, 'x');
    expect(watch.coverOf({ view, rect: view.getBoundingClientRect() })).toBe('drag');
    document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
    expect(watch.coverOf({ view, rect: view.getBoundingClientRect() })).toBeNull();
    watch.stop();
  });

  it('leaves the view alone for a tooltip parked off screen', () => {
    const tooltip = document.createElement('span');
    tooltip.setAttribute('role', 'tooltip');
    giveRect({ element: tooltip, rect: { x: -9999, y: -9999, width: 120, height: 28 } });
    document.body.append(tooltip);

    expect(coversView()).toBe(false);
  });

  it('covers a view that a toast stack marked as its cover crosses', () => {
    const stack = document.createElement('div');
    stack.setAttribute('data-toast-cover', '');
    giveRect({ element: stack, rect: { x: 800, y: 700, width: 360, height: 100 } });
    document.body.append(stack);

    expect(coversView()).toBe(true);
  });
});
