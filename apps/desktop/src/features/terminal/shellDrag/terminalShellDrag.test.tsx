// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import { importStore, resetStoryStore, type StoryStore } from '../../../store/storyHarness';
import { dockGridOwner } from '../../../store/slices/drawer/dockGridWrites';
import { EMPTY_DRAWER_GRID } from '../../../store/slices/drawer/state';
import { terminalPanelsOf } from '../../../store/slices/drawer/terminalPanels/terminalPanelsOf';
import { TerminalShellDropGhost } from './TerminalShellDropGhost';
import { terminalShellDrag } from './terminalShellDrag';
import { terminalShellDragStore } from './terminalShellDragStore';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-ledger-core' });

type TabParams = {
  readonly id: string;
  readonly title: string;
};

const tabOf = ({ id, title }: TabParams): TerminalTab => ({
  id: brandId<TerminalTabId>({ value: id }),
  owner: { kind: 'workspace', workspaceId: WORKSPACE },
  title,
  cwd: null,
  status: 'running',
  createdAt: 0,
});

const DEV = tabOf({ id: 'tab-harborline-dev', title: 'dev' });
const TEST = tabOf({ id: 'tab-harborline-test', title: 'test' });
const LOGS = tabOf({ id: 'tab-harborline-logs', title: 'logs' });
const BUILD = tabOf({ id: 'tab-harborline-build', title: 'build' });

const KNOWN = [DEV.id, TEST.id, LOGS.id];

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
});

type RectParams = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

const rectAttr = ({ x, y, width, height }: RectParams): string => `${x},${y},${width},${height}`;

const stubRects = (): void => {
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function stubbedRect(
    this: Element,
  ) {
    const raw = this.getAttribute('data-rect');
    if (raw === null) {
      return original.call(this);
    }
    const [x = 0, y = 0, width = 0, height = 0] = raw.split(',').map(Number);
    return new DOMRect(x, y, width, height);
  });
};

type StripParams = {
  readonly panelKey: string;
  readonly tabs: ReadonlyArray<TerminalTab>;
  readonly top: number;
};

const strip = ({ panelKey, tabs, top }: StripParams) => (
  <div
    key={panelKey}
    data-dock-panel-head=""
    data-rect={rectAttr({ x: 0, y: top, width: 400, height: 40 })}
  >
    <div data-terminal-strip="" data-terminal-panel={panelKey}>
      {tabs.map((tab, index) => (
        <div
          key={tab.id}
          data-terminal-tab={tab.id}
          data-terminal-name={tab.title}
          data-rect={rectAttr({ x: 10 + index * 80, y: top + 8, width: 76, height: 24 })}
          onPointerDown={(event) =>
            terminalShellDrag.press({
              event,
              tab,
              panelKey: panelKey === 'terminal' ? 'terminal' : 'terminal:2',
              known: KNOWN,
            })
          }
          onKeyDown={(event) => {
            if (terminalShellDrag.key({ event })) {
              return;
            }
            if (event.key === 'Enter' && event.shiftKey) {
              terminalShellDrag.lift({
                tab,
                panelKey: panelKey === 'terminal' ? 'terminal' : 'terminal:2',
                known: KNOWN,
              });
            }
          }}
        >
          <button type="button" role="tab">
            {tab.title}
          </button>
        </div>
      ))}
    </div>
  </div>
);

type StripsParams = {
  readonly strips: ReadonlyArray<StripParams>;
};

const renderStrips = ({ strips }: StripsParams) =>
  render(
    <div data-dock-pane="terminal" data-rect={rectAttr({ x: 0, y: 0, width: 400, height: 300 })}>
      {strips.map((item) => strip(item))}
      <TerminalShellDropGhost panelKey="terminal" />
    </div>,
  );

type PointParams = {
  readonly type: string;
  readonly x: number;
  readonly y: number;
};

const flush = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

const point = ({ type, x, y }: PointParams): void => {
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1 }));
  });
};

type DragParams = {
  readonly id: string;
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
};

const drag = async ({ id, from, to }: DragParams): Promise<void> => {
  const tab = document.querySelector(`[data-terminal-tab="${id}"]`);
  if (tab === null) {
    throw new Error('the tab is drawn');
  }
  fireEvent.pointerDown(tab, { button: 0, clientX: from.x, clientY: from.y });
  point({ type: 'pointermove', ...from, x: from.x + 6 });
  point({ type: 'pointermove', ...to });
  point({ type: 'pointerup', ...to });
  await flush();
};

type KeyParams = {
  readonly key: string;
};

const keyDown = ({ key }: KeyParams) => {
  const tab = document.querySelector('[data-terminal-tab] [role="tab"]');
  if (tab === null) {
    throw new Error('a tab is drawn');
  }
  act(() => {
    fireEvent.keyDown(tab, { key });
  });
};

const panels = () =>
  terminalPanelsOf({ grid: store.getState().drawerGrid ?? EMPTY_DRAWER_GRID, known: KNOWN }).map(
    (panel) => ({ key: panel.key, shells: panel.shells, side: panel.side }),
  );

const ONE_STRIP: ReadonlyArray<StripParams> = [
  { panelKey: 'terminal', tabs: [DEV, TEST, LOGS], top: 0 },
];

describe('dragging a shell tab of a Terminal', () => {
  beforeEach(async () => {
    await resetStoryStore();
    dockGridOwner.take({ workspaceId: WORKSPACE });
    store.setState({ currentWorkspaceId: WORKSPACE });
    store
      .getState()
      .openDrawer({ kind: 'terminal', sessionId: null, payload: { terminalId: DEV.id } });
    stubRects();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('reorders along the strip and draws an insert line while it hovers', async () => {
    renderStrips({ strips: ONE_STRIP });
    const tab = document.querySelector('[data-terminal-tab="tab-harborline-logs"]');
    if (tab === null) {
      throw new Error('the tab is drawn');
    }
    fireEvent.pointerDown(tab, { button: 0, clientX: 180, clientY: 20 });
    point({ type: 'pointermove', x: 186, y: 20 });
    point({ type: 'pointermove', x: 8, y: 20 });

    expect(terminalShellDragStore.get()?.hover?.words).toBe('Position 1 in this Terminal');
    expect(document.querySelector('[data-drop-mark="insert"]')).not.toBeNull();

    point({ type: 'pointerup', x: 8, y: 20 });
    await flush();

    await waitFor(() =>
      expect(panels()).toEqual([
        { key: 'terminal', shells: [LOGS.id, DEV.id, TEST.id], side: null },
      ]),
    );
  });

  it('tears a shell off the head into a new panel on the right', async () => {
    renderStrips({ strips: ONE_STRIP });

    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 380, y: 200 } });

    await waitFor(() =>
      expect(panels()).toEqual([
        { key: 'terminal', shells: [DEV.id, LOGS.id], side: null },
        { key: 'terminal:2', shells: [TEST.id], side: 'right' },
      ]),
    );
  });

  it('tears a shell down into a new panel under the first', async () => {
    renderStrips({ strips: ONE_STRIP });

    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 100, y: 290 } });

    await waitFor(() =>
      expect(panels()[1]).toEqual({ key: 'terminal:2', shells: [TEST.id], side: 'down' }),
    );
  });

  it('does not tear until the pointer leaves the head by more than 12 px', async () => {
    renderStrips({ strips: ONE_STRIP });

    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 380, y: 50 } });

    expect(panels()).toHaveLength(1);
  });

  it('joins a shell by dropping it on another strip', async () => {
    renderStrips({ strips: ONE_STRIP });
    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 380, y: 200 } });
    await waitFor(() => expect(panels()).toHaveLength(2));
    cleanup();
    renderStrips({
      strips: [
        { panelKey: 'terminal', tabs: [DEV, LOGS], top: 0 },
        { panelKey: 'terminal:2', tabs: [TEST], top: 120 },
      ],
    });

    await drag({ id: TEST.id, from: { x: 100, y: 140 }, to: { x: 8, y: 20 } });

    await waitFor(() =>
      expect(panels()).toEqual([
        { key: 'terminal', shells: [TEST.id, DEV.id, LOGS.id], side: null },
      ]),
    );
  });

  it('offers no new panel once there are three', async () => {
    renderStrips({ strips: ONE_STRIP });
    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 380, y: 200 } });
    await waitFor(() => expect(panels()).toHaveLength(2));
    cleanup();
    renderStrips({
      strips: [
        { panelKey: 'terminal', tabs: [DEV, BUILD, LOGS], top: 0 },
        { panelKey: 'terminal:2', tabs: [TEST], top: 120 },
        { panelKey: 'terminal:3', tabs: [BUILD], top: 240 },
      ],
    });
    const before = store.getState().drawerGrid;

    await drag({ id: DEV.id, from: { x: 100, y: 20 }, to: { x: 380, y: 200 } });

    expect(store.getState().drawerGrid).toBe(before);
  });

  it('brings the shell back with one undo after a tear', async () => {
    renderStrips({ strips: ONE_STRIP });
    const before = store.getState().drawerGrid;
    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 380, y: 200 } });
    await waitFor(() => expect(panels()).toHaveLength(2));

    expect(await store.getState().undoLastOperation({})).toBe(true);

    expect(store.getState().drawerGrid).toStrictEqual(before);
  });

  it('keeps the old grid and says nothing moved when the drop lands nowhere', async () => {
    renderStrips({ strips: ONE_STRIP });
    const before = store.getState().drawerGrid;

    await drag({ id: TEST.id, from: { x: 100, y: 20 }, to: { x: 100, y: 150 } });

    expect(store.getState().drawerGrid).toBe(before);
    expect(terminalShellDragStore.get()).toBeNull();
  });

  it('lifts with Shift Enter, chooses with the arrows and drops with Enter', async () => {
    renderStrips({ strips: ONE_STRIP });
    const tab = document.querySelector('[data-terminal-tab="tab-harborline-test"]');
    if (tab === null) {
      throw new Error('the tab is drawn');
    }

    fireEvent.keyDown(tab, { key: 'Enter', shiftKey: true });
    expect(terminalShellDragStore.get()?.isKeyboard).toBe(true);
    keyDown({ key: 'ArrowRight' });
    keyDown({ key: 'ArrowRight' });
    keyDown({ key: 'ArrowRight' });
    expect(terminalShellDragStore.get()?.hover?.words).toBe('Right of Terminal, new panel');
    keyDown({ key: 'Enter' });
    await flush();

    await waitFor(() =>
      expect(panels()[1]).toEqual({ key: 'terminal:2', shells: [TEST.id], side: 'right' }),
    );
  });

  it('cancels a lifted shell with Escape and leaves the grid alone', () => {
    renderStrips({ strips: ONE_STRIP });
    const before = store.getState().drawerGrid;
    const tab = document.querySelector('[data-terminal-tab="tab-harborline-test"]');
    if (tab === null) {
      throw new Error('the tab is drawn');
    }

    fireEvent.keyDown(tab, { key: 'Enter', shiftKey: true });
    keyDown({ key: 'ArrowRight' });
    keyDown({ key: 'Escape' });

    expect(terminalShellDragStore.get()).toBeNull();
    expect(store.getState().drawerGrid).toBe(before);
  });
});
