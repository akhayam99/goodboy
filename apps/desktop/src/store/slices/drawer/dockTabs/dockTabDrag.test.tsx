// @vitest-environment happy-dom

import { useContext } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import {
  AppShell,
  DockCellContext,
  DrawerColumn,
  DrawerFrame,
  type DockGridSpec,
} from '@goodboy/ui';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeShellPanel } from '../../../../shared/shellFocus/closeShellPanel';
import { moveShellPanel } from '../../../../shared/shellFocus/moveShellPanel';
import { importStore, resetStoryStore, type StoryStore } from '../../../storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).dbLibModuleMock(),
);

const PAGE = new DOMRect(0, 0, 900, 700);
const DOCK = new DOMRect(900, 0, 600, 700);

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const Cell = () => {
  const key = useContext(DockCellContext) ?? 'none';
  return (
    <DrawerFrame isDock title={key} onClose={() => undefined}>
      <p>{key}</p>
    </DrawerFrame>
  );
};

const stubGeometry = () => {
  class Observer {
    private readonly callback: (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;
    constructor(callback: Observer['callback']) {
      this.callback = callback;
    }
    observe(target: Element) {
      this.callback([
        { contentRect: { width: target.hasAttribute('data-drawer-edge') ? 44 : 2600 } },
      ]);
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', Observer);
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    if (this.hasAttribute('data-drawer-main')) {
      return PAGE;
    }
    if (this.hasAttribute('data-dock-scene')) {
      return new DOMRect(0, 0, 1500, 700);
    }
    if (this.hasAttribute('data-dock-grid') || this.hasAttribute('data-dock-pane')) {
      return DOCK;
    }
    return original.call(this);
  });
};

const specOf = (): DockGridSpec => {
  const grid = store.getState().drawerGrid;
  const keys = grid.tabs?.monitoring?.keys ?? ['monitoring'];
  const members = keys
    .filter((key) => key !== 'monitoring')
    .map((key) => ({ key, sizing: 'tool' as const, label: key }));
  return {
    columns: grid.columns.map((column) =>
      column
        .filter((panel) => keys.includes(panel.kind) === (panel.kind === 'monitoring'))
        .map((panel) => ({
          key: panel.kind,
          sizing: 'side' as const,
          label: panel.kind,
          ...(panel.kind === 'monitoring' && keys.length > 1
            ? {
                tabs: {
                  keys,
                  active: grid.tabs?.monitoring?.active ?? 'monitoring',
                  members,
                },
              }
            : {}),
        })),
    ),
    focus: 'page',
    onFocus: () => undefined,
    onClose: closeShellPanel,
    onMove: moveShellPanel,
  };
};

const renderDock = () =>
  render(
    <AppShell
      main={
        <DrawerColumn
          main={<p>Board</p>}
          drawer={<Cell />}
          dockGrid={specOf()}
          frame="sheet"
          ariaLabel="Side panel"
          resizeLabel="Resize side panel"
        />
      }
    />,
  );

type PointParams = {
  readonly type: string;
  readonly x: number;
  readonly y: number;
};

const point = ({ type, x, y }: PointParams) => {
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1 }));
  });
};

const nextFrame = async () => {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
};

const tabOf = ({ key }: { readonly key: string }): HTMLElement => {
  const tab = document.querySelector<HTMLElement>(`[data-dock-tab="${key}"]`);
  if (tab === null) {
    throw new Error(`the ${key} tab is drawn`);
  }
  return tab;
};

const layoutOf = () => ({
  columns: store.getState().drawerGrid.columns.map((column) => column.map((panel) => panel.kind)),
  tabs: store.getState().drawerGrid.tabs?.monitoring?.keys,
});

describe('a merged cell with two tabs', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    store.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    await store.getState().moveDockPanel({
      sessionId: null,
      kind: 'browser',
      target: { at: 'tab', key: 'monitoring' },
      unit: 'cell',
    });
    stubGeometry();
    vi.stubGlobal('innerWidth', 1600);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('carries an x on each tab that closes only that tool', () => {
    renderDock();
    const close = document.querySelector('[aria-label="Close browser"]');
    if (close === null) {
      throw new Error('the Browser tab carries an x');
    }

    fireEvent.click(close);

    expect(
      store
        .getState()
        .drawerGrid.columns.flat()
        .map((panel) => panel.kind),
    ).toEqual(['monitoring']);
  });

  it('pulls a tab out to the right edge as a column of its own, and Cmd Z puts it back', async () => {
    renderDock();
    fireEvent.pointerDown(tabOf({ key: 'browser' }), {
      clientX: 1000,
      clientY: 20,
      button: 0,
      buttons: 1,
    });
    point({ type: 'pointermove', x: 1100, y: 60 });
    await nextFrame();
    point({ type: 'pointermove', x: 1480, y: 300 });
    await nextFrame();
    await nextFrame();

    await vi.waitFor(() =>
      expect(document.querySelector('[data-drop-live]')?.textContent).toContain('right'),
    );
    expect(layoutOf().tabs).toEqual(['monitoring', 'browser']);

    point({ type: 'pointerup', x: 1480, y: 300 });
    await nextFrame();

    expect(layoutOf().columns).toEqual([['monitoring'], ['browser']]);

    await store.getState().undoLastOperation({});

    expect(layoutOf().tabs).toEqual(['monitoring', 'browser']);
  });

  it('puts the tab back when Esc cancels the drag', async () => {
    renderDock();
    fireEvent.pointerDown(tabOf({ key: 'browser' }), {
      clientX: 1000,
      clientY: 20,
      button: 0,
      buttons: 1,
    });
    point({ type: 'pointermove', x: 1100, y: 60 });
    await nextFrame();
    point({ type: 'pointermove', x: 1480, y: 300 });
    await nextFrame();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    point({ type: 'pointerup', x: 1480, y: 300 });
    await nextFrame();

    expect(layoutOf().tabs).toEqual(['monitoring', 'browser']);
  });
});
