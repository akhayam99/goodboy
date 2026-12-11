// @vitest-environment happy-dom

import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STUDIO_RAIL_MAX,
  STUDIO_RAIL_MIN,
  STUDIO_RAIL_WIDTHS,
  StudioRailLayout,
  readStudioRailWidth,
  studioRailStorageKey,
} from '../components/StudioRailLayout';
import { innerColumnStore } from '../innerColumnStore';
import { studioRailFoldKey, useStudioRailFold } from '../useStudioRailFold';

const WIDTH_VAR = '--goodboy-studio-rail-width';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type LayoutProps = Partial<ComponentProps<typeof StudioRailLayout>>;

const renderLayout = (props: LayoutProps = {}) =>
  render(
    <StudioRailLayout
      rail={<p>Rail content</p>}
      detail={<p>Detail content</p>}
      railLabel="Project navigation"
      railWidth="standard"
      surface="guide"
      {...props}
    />,
  );

const railWidth = (): string =>
  screen
    .getByRole('complementary', { name: 'Project navigation' })
    .parentElement?.style.getPropertyValue(WIDTH_VAR) ?? '';

const handle = () => screen.getByRole('separator', { name: 'Resize project navigation' });

describe('StudioRailLayout', () => {
  it('renders an accessible rail beside its detail region', () => {
    renderLayout();

    expect(screen.getByRole('complementary', { name: 'Project navigation' })).toBeDefined();
    expect(screen.getByText('Rail content')).toBeDefined();
    expect(screen.getByText('Detail content')).toBeDefined();
    expect(handle().getAttribute('aria-valuenow')).toBe(String(STUDIO_RAIL_WIDTHS.standard));
  });

  it('wraps aside and detail sheet in a flex row so hosts cannot break the layout', () => {
    renderLayout();

    const aside = screen.getByRole('complementary', { name: 'Project navigation' });
    const wrapper = aside.parentElement;

    if (wrapper == null) {
      throw new Error('wrapper not found');
    }

    expect(wrapper.classList.contains('flex')).toBe(true);
    expect(Array.from(wrapper.children).map((child) => child.tagName)).toEqual(['ASIDE', 'DIV']);

    const [asideChild, detailChild] = wrapper.children;

    if (asideChild == null || detailChild == null) {
      throw new Error('wrapper children not found');
    }

    expect(asideChild).toBe(aside);
    expect((detailChild as HTMLElement).dataset.sheet).toBe('wrapped');
    expect(detailChild.textContent).toBe('Detail content');
  });

  it('lets the detail column shrink under its content instead of pushing the pane wide', () => {
    renderLayout();

    const detail = screen.getByText('Detail content').parentElement;
    expect(detail?.className).toContain('min-w-0');
    expect(detail?.className).toContain('flex-1');
  });

  it('reads a saved width back clamped, under a key of its own studio', () => {
    localStorage.setItem(studioRailStorageKey({ surface: 'guide' }), '9000');
    localStorage.setItem(studioRailStorageKey({ surface: 'chat' }), '300');

    renderLayout({ surface: 'guide' });

    expect(railWidth()).toBe(`${STUDIO_RAIL_MAX}px`);
    expect(readStudioRailWidth({ surface: 'chat', railWidth: 'narrow' })).toBe(300);
    expect(readStudioRailWidth({ surface: 'inbox', railWidth: 'narrow' })).toBe(
      STUDIO_RAIL_WIDTHS.narrow,
    );
  });

  it('steps with the arrow keys, stops at its bounds and saves each step', () => {
    renderLayout();

    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(localStorage.getItem(studioRailStorageKey({ surface: 'guide' }))).toBe('296');

    fireEvent.keyDown(handle(), { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(handle(), { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(handle(), { key: 'ArrowLeft', shiftKey: true });

    expect(railWidth()).toBe(`${STUDIO_RAIL_MIN}px`);
    expect(localStorage.getItem(studioRailStorageKey({ surface: 'guide' }))).toBe(
      String(STUDIO_RAIL_MIN),
    );
  });

  it('goes back to its default width on double click', () => {
    localStorage.setItem(studioRailStorageKey({ surface: 'guide' }), '400');
    renderLayout();

    fireEvent.doubleClick(handle());

    expect(railWidth()).toBe(`${STUDIO_RAIL_WIDTHS.standard}px`);
    expect(localStorage.getItem(studioRailStorageKey({ surface: 'guide' }))).toBe(
      String(STUDIO_RAIL_WIDTHS.standard),
    );
  });

  it('drags through a CSS variable: no write and no detail render until release', () => {
    let detailRenders = 0;
    const Detail = () => {
      detailRenders += 1;
      return <p>Detail content</p>;
    };
    renderLayout({ detail: <Detail /> });
    const setItem = vi.spyOn(localStorage, 'setItem');

    fireEvent.mouseDown(handle(), { button: 0, clientX: 300 });
    const rendersAtStart = detailRenders;
    Array.from({ length: 50 }).forEach((_, index) =>
      fireEvent.mouseMove(window, { clientX: 300 + index }),
    );

    expect(setItem).not.toHaveBeenCalled();
    expect(detailRenders).toBe(rendersAtStart);
    expect(railWidth()).toBe(`${STUDIO_RAIL_WIDTHS.standard + 49}px`);

    fireEvent.mouseUp(window);

    expect(setItem).toHaveBeenCalledOnce();
    expect(setItem).toHaveBeenCalledWith(
      studioRailStorageKey({ surface: 'guide' }),
      String(STUDIO_RAIL_WIDTHS.standard + 49),
    );
  });

  it('draws no fold control and no header row unless the page asks for one', () => {
    renderLayout();

    const rail = screen.getByRole('complementary', { name: 'Project navigation' });

    expect(screen.queryByRole('button', { name: 'Hide project navigation' })).toBeNull();
    expect(rail.firstElementChild?.textContent).toBe('Rail content');
  });

  it('clamps a saved width to the min and max a page passes', () => {
    localStorage.setItem(studioRailStorageKey({ surface: 'guide' }), '9000');
    const first = renderLayout({ min: 240, max: 360 });

    expect(railWidth()).toBe('360px');

    first.unmount();
    localStorage.setItem(studioRailStorageKey({ surface: 'guide' }), '10');
    renderLayout({ min: 240, max: 360 });

    expect(railWidth()).toBe('240px');
    expect(handle().getAttribute('aria-valuemin')).toBe('240');
    expect(handle().getAttribute('aria-valuemax')).toBe('360');
    expect(
      readStudioRailWidth({ surface: 'guide', railWidth: 'standard', min: 240, max: 360 }),
    ).toBe(240);
  });

  it('hides the rail and its handle while collapsed and keeps the detail', () => {
    renderLayout({ isCollapsed: true, onCollapsedChange: vi.fn() });

    expect(screen.queryByRole('complementary', { name: 'Project navigation' })).toBeNull();
    expect(screen.queryByRole('separator', { name: 'Resize project navigation' })).toBeNull();
    expect(screen.getByText('Detail content')).toBeDefined();
  });

  it('puts the fold control first in the header row, then the header, and reports the fold', () => {
    const onCollapsedChange = vi.fn();
    renderLayout({ railHeader: <p>Header content</p>, onCollapsedChange });

    const rail = screen.getByRole('complementary', { name: 'Project navigation' });
    const row = rail.firstElementChild;
    const hide = screen.getByRole('button', { name: 'Hide project navigation' });

    expect(row?.textContent).toContain('Header content');
    expect(row?.firstElementChild?.contains(hide)).toBe(true);
    expect(hide.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(hide);

    expect(onCollapsedChange).toHaveBeenCalledWith(true);
  });

  it('keeps a Show control at the rail edge while folded, unless it cannot dock', () => {
    const onCollapsedChange = vi.fn();
    const { unmount } = renderLayout({ isCollapsed: true, onCollapsedChange });

    const show = screen.getByRole('button', { name: 'Show project navigation' });
    expect(show.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(show);
    expect(onCollapsedChange).toHaveBeenCalledWith(false);
    unmount();

    renderLayout({ isCollapsed: true, onCollapsedChange, canUnfold: false });
    expect(screen.queryByRole('button', { name: 'Show project navigation' })).toBeNull();
  });

  it('draws the folded actions under the Show control', () => {
    renderLayout({
      isCollapsed: true,
      onCollapsedChange: vi.fn(),
      foldedActions: <button type="button">Search project navigation</button>,
    });

    const strip = document.querySelector('[data-studio-rail-unfold]');
    const buttons = Array.from(strip?.querySelectorAll('button') ?? []).map(
      (button) => button.getAttribute('aria-label') ?? button.textContent,
    );
    expect(buttons).toEqual(['Show project navigation', 'Search project navigation']);
  });

  it('offers its fold to the inner column key only while it can fold', () => {
    const onCollapsedChange = vi.fn();
    const { unmount } = renderLayout({ onCollapsedChange });

    expect(innerColumnStore.current()?.label).toBe('Hide project navigation');
    innerColumnStore.toggleCurrent();
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    unmount();

    renderLayout({});
    expect(innerColumnStore.current()).toBeNull();
  });

  describe('below 880px of page', () => {
    const FoldedPage = () => {
      const fold = useStudioRailFold({ surface: 'guide' });
      return (
        <StudioRailLayout
          rail={<p>Rail content</p>}
          detail={<button type="button">Detail action</button>}
          railLabel="Project navigation"
          railWidth="standard"
          surface="guide"
          isCollapsed={fold.isCollapsed}
          onCollapsedChange={fold.setFolded}
        />
      );
    };
    type ObserverCallback = (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;
    const stubPage = (width: number) => {
      class StubObserver {
        private readonly callback: ObserverCallback;
        constructor(callback: ObserverCallback) {
          this.callback = callback;
        }
        observe() {
          this.callback([{ contentRect: { width } }]);
        }
        disconnect() {}
      }
      vi.stubGlobal('ResizeObserver', StubObserver);
    };
    const rail = () => screen.queryByRole('complementary', { name: 'Project navigation' });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('folds the list from its own width, with no ref from the page', () => {
      stubPage(800);
      render(<FoldedPage />);

      expect(rail()).toBeNull();
      screen.getByRole('button', { name: 'Show project navigation' });
    });

    it('opens the list over the page, leaves the page live, and Esc folds it again', () => {
      stubPage(800);
      render(<FoldedPage />);

      fireEvent.click(screen.getByRole('button', { name: 'Show project navigation' }));

      expect(rail()?.dataset['railOverPage']).toBe('');
      expect(rail()?.className).toContain('absolute');
      expect(screen.getByRole('button', { name: 'Detail action' }).closest('[inert]')).toBeNull();
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(rail()).toBeNull();
      expect(localStorage.getItem(studioRailFoldKey({ surface: 'guide' }))).toBeNull();
    });

    it('opens it from the inner column key too', () => {
      stubPage(800);
      render(<FoldedPage />);

      expect(innerColumnStore.current()?.label).toBe('Show project navigation');
      act(() => {
        innerColumnStore.toggleCurrent();
      });
      expect(rail()?.dataset['railOverPage']).toBe('');
    });

    it('opens a rail drawn apart from its page over that page, and Esc folds it again', () => {
      const RailOnly = () => {
        const fold = useStudioRailFold({ surface: 'framed' });
        return (
          <StudioRailLayout
            rail={<p>Rail content</p>}
            detail={null}
            railLabel="Files"
            railWidth="wide"
            surface="framed"
            placement="page"
            hasPageOutside
            isCollapsed={fold.isCollapsed}
            onCollapsedChange={fold.setFolded}
          />
        );
      };
      stubPage(800);
      render(<RailOnly />);
      const files = () => screen.queryByRole('complementary', { name: 'Files' });

      expect(files()).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Show files' }));

      expect(files()?.dataset['railOverPage']).toBe('');
      expect(files()?.className).toContain('absolute');
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(files()).toBeNull();
      screen.getByRole('button', { name: 'Show files' });
    });

    it('docks the list beside the page again from 880', () => {
      stubPage(880);
      render(<FoldedPage />);

      expect(rail()?.dataset['railOverPage']).toBeUndefined();
      expect(rail()?.className).not.toContain('absolute');
    });
  });

  it('draws the resize line above the sticky header a detail page pins at its left edge', () => {
    renderLayout();

    const wrapper = handle().closest('[data-rail-handle]');
    expect(wrapper?.className.split(' ')).toContain('z-30');
  });

  it('renders only the detail, with no rail and no handle, when the rail is null', () => {
    renderLayout({ rail: null });

    expect(screen.queryByRole('complementary', { name: 'Project navigation' })).toBeNull();
    expect(screen.queryByRole('separator', { name: 'Resize project navigation' })).toBeNull();
    expect(screen.getByText('Detail content')).toBeDefined();
  });
});
