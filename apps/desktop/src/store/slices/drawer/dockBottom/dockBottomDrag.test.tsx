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

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

const Cell = () => {
  const key = useContext(DockCellContext) ?? 'none';
  return (
    <DrawerFrame title={key === 'monitoring' ? 'Monitor' : 'Browser'} onClose={() => undefined}>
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
    return original.call(this);
  });
};

const renderDock = () => {
  const spec: DockGridSpec = {
    columns: [[{ key: 'monitoring', sizing: 'side' }], [{ key: 'browser', sizing: 'tool' }]],
    focus: 'page',
    onFocus: () => undefined,
    onMove: ({ key, target }) => {
      const kind = key === 'monitoring' ? 'monitoring' : 'browser';
      return store.getState().moveDockPanel({ workspaceId: null, kind, target });
    },
  };
  render(
    <AppShell
      main={
        <DrawerColumn
          main={<p>Board</p>}
          drawer={<Cell />}
          dockGrid={spec}
          frame="sheet"
          ariaLabel="Side panel"
          resizeLabel="Resize side panel"
        />
      }
    />,
  );
};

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

describe('dragging a tool to the foot of the page', () => {
  beforeEach(async () => {
    await resetStoryStore();
    store.getState().openDrawer({ kind: 'monitoring', sessionId: null, payload: null });
    store.getState().openDrawer({ kind: 'browser', sessionId: null, payload: null });
    stubGeometry();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('previews the layout under the pointer, then the drop seats the tool under the page', async () => {
    renderDock();
    const source = document.querySelector<HTMLElement>(
      '[data-dock-pane="monitoring"] [data-dock-drag-source]',
    );
    if (source === null) {
      throw new Error('the Monitor head is a drag source');
    }
    fireEvent.pointerDown(source, { clientX: 1000, clientY: 20, button: 0, buttons: 1 });
    point({ type: 'pointermove', x: 1010, y: 40 });
    await nextFrame();
    point({ type: 'pointermove', x: 450, y: 660 });
    await nextFrame();
    await nextFrame();

    expect(document.querySelector('[data-drop-live]')?.textContent).toContain(
      'Under the whole page',
    );
    expect(store.getState().drawerGrid.bottom).toBeUndefined();

    point({ type: 'pointerup', x: 450, y: 660 });
    await nextFrame();

    expect(store.getState().drawerGrid.bottom?.keys).toEqual(['monitoring']);
  });
});
