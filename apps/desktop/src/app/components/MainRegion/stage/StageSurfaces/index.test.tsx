// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../KeepAliveWorkSurface', async () =>
  (await import('./testing/surfaceProbe')).probeModule(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { paneRectsOf, StageToolHostContext, type PaneNode } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { WORKSPACE_ID, seedBoardScene } from '../../../MockScene/scenes/BoardScene';
import { StageSurfaces } from '.';
import { probeLog, resetProbeLog, toolHostNode } from './testing/surfaceProbe';

const WIDTH = 1400;
const HEIGHT = 700;

let useAppStore: StoryStore;
let ids: ReadonlyArray<SessionId> = [];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ gh_run: { stdout: '', stderr: '', exitCode: 0 }, worktree_status: null });
  seedBoardScene();
  resetProbeLog();
  ids = useAppStore.getState().sessions.map((session) => session.id);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: WIDTH,
    bottom: HEIGHT,
    width: WIDTH,
    height: HEIGHT,
    toJSON: () => ({}),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

type LeafParams = {
  readonly id: string;
};

const leaf = ({ id }: LeafParams): PaneNode => ({ kind: 'leaf', id });

type SplitParams = {
  readonly axis: 'row' | 'column';
  readonly children: ReadonlyArray<PaneNode>;
  readonly weights?: ReadonlyArray<number>;
};

const split = ({ axis, children, weights }: SplitParams): PaneNode => ({
  kind: 'split',
  axis,
  weights: weights ?? children.map(() => 1 / children.length),
  children,
});

const row = (...children: ReadonlyArray<PaneNode>): PaneNode => split({ axis: 'row', children });

const column = (...children: ReadonlyArray<PaneNode>): PaneNode =>
  split({ axis: 'column', children });

type ViewParams = {
  readonly tree: PaneNode | null;
  readonly activeId: SessionId;
  readonly shown: ReadonlyArray<SessionId>;
};

const viewOf = ({ tree, activeId, shown }: ViewParams) => (
  <ToastProvider>
    <StageToolHostContext.Provider value={toolHostNode}>
      <StageSurfaces workspaceId={WORKSPACE_ID} tree={tree} activeId={activeId} ids={shown} />
    </StageToolHostContext.Provider>
  </ToastProvider>
);

const cellOf = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-pane-cell="${id}"]`);
  if (found === null) {
    throw new Error(`no cell for ${id}`);
  }
  return found;
};

const boxOf = (id: string) => {
  const style = cellOf(id).style;
  return {
    x: parseFloat(style.left),
    y: parseFloat(style.top),
    width: parseFloat(style.width),
    height: parseFloat(style.height),
  };
};

type TreeParams = {
  readonly count: number;
};

const treeOf = ({ count }: TreeParams): PaneNode | null => {
  const [a = '', b = '', c = '', d = ''] = ids;
  if (count === 1) {
    return null;
  }
  if (count === 2) {
    return row(leaf({ id: a }), leaf({ id: b }));
  }
  if (count === 3) {
    return row(leaf({ id: a }), leaf({ id: b }), leaf({ id: c }));
  }
  return row(leaf({ id: a }), column(leaf({ id: b }), leaf({ id: c })), leaf({ id: d }));
};

describe('StageSurfaces geometry', () => {
  it.each([1, 2, 3, 4])(
    'gives every cell of %i cells a real box that fills its track',
    async (count) => {
      const shown = ids.slice(0, count);
      const tree = treeOf({ count });
      const active = shown[0];
      if (active === undefined) {
        throw new Error('the board seed needs four sessions');
      }
      render(viewOf({ tree, activeId: active, shown }));
      await screen.findAllByRole('group').catch(() => []);

      const expected = tree === null ? [] : paneRectsOf({ tree, width: WIDTH, height: HEIGHT });
      expected.forEach((rect) => {
        const box = boxOf(rect.id);
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
        expect(box.x).toBeCloseTo(rect.x, 2);
        expect(box.y).toBeCloseTo(rect.y, 2);
        expect(box.width).toBeCloseTo(rect.width, 2);
        expect(box.height).toBeCloseTo(rect.height, 2);
        expect(box.x + box.width).toBeLessThanOrEqual(WIDTH + 0.001);
        expect(box.y + box.height).toBeLessThanOrEqual(HEIGHT + 0.001);
      });
      const area = expected.reduce((sum, rect) => sum + rect.width * rect.height, 0);
      expect(expected.length > 0 ? area / (WIDTH * HEIGHT) : 1).toBeGreaterThan(0.9);
    },
  );
});

describe('StageSurfaces focus border', () => {
  it('marks only the focused cell when two cells or more show', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    render(viewOf({ tree: row(leaf({ id: a }), leaf({ id: b })), activeId: b, shown: [a, b] }));
    await screen.findByTestId(`probe-${b}`);
    expect(cellOf(b).hasAttribute('data-pane-focused')).toBe(true);
    expect(cellOf(a).hasAttribute('data-pane-focused')).toBe(false);
  });

  it('marks no cell on a single session', async () => {
    const [a] = ids;
    if (a === undefined) {
      throw new Error('the board seed needs a session');
    }
    render(viewOf({ tree: null, activeId: a, shown: [a] }));
    await screen.findByTestId(`probe-${a}`);
    expect(document.querySelector('[data-pane-focused]')).toBeNull();
  });
});

describe('StageSurfaces in a window too narrow for its cells', () => {
  const narrow = (): void => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, 600, HEIGHT),
    );
  };

  it('shows the session you are in under the names of all of them, and a name opens the other', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    narrow();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID, currentSessionId: a });
    render(viewOf({ tree: row(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b] }));
    await screen.findByTestId(`probe-${a}`);

    const names = within(screen.getByRole('tablist', { name: 'Open on this page' }));
    expect(names.getAllByRole('tab')).toHaveLength(2);
    expect(boxOf(a).width).toBe(600);
    expect(document.querySelectorAll('[role="separator"]')).toHaveLength(0);

    const [, second] = names.getAllByRole('tab');
    if (second === undefined) {
      throw new Error('the row names both sessions');
    }
    fireEvent.click(second);
    await waitFor(() => expect(useAppStore.getState().currentSessionId).toBe(b));
  });

  it('draws no names when every cell fits', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    render(viewOf({ tree: row(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b] }));
    await screen.findByTestId(`probe-${a}`);

    expect(screen.queryByRole('tablist', { name: 'Open on this page' })).toBeNull();
    expect(cellOf(a).hasAttribute('data-pane-quiet')).toBe(false);
    expect(cellOf(b).hasAttribute('data-pane-quiet')).toBe(true);
  });
});

describe('StageSurfaces mounting', () => {
  it('keeps every surface mounted through open, stack, swap, resize, maximize, restore, close and undo', async () => {
    const [a, b, c] = ids;
    if (a === undefined || b === undefined || c === undefined) {
      throw new Error('the board seed needs three sessions');
    }
    const view = render(viewOf({ tree: null, activeId: a, shown: [a] }));
    await screen.findByTestId(`probe-${a}`);
    const scroller = screen.getByTestId(`probe-${a}`);
    scroller.scrollTop = 120;

    const steps: ReadonlyArray<ViewParams> = [
      { tree: row(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b] },
      { tree: column(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b] },
      { tree: column(leaf({ id: b }), leaf({ id: a })), activeId: a, shown: [a, b] },
      {
        tree: split({
          axis: 'column',
          children: [leaf({ id: b }), leaf({ id: a })],
          weights: [0.3, 0.7],
        }),
        activeId: a,
        shown: [a, b],
      },
      { tree: null, activeId: a, shown: [a, b] },
      { tree: row(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b] },
      {
        tree: row(leaf({ id: a }), leaf({ id: b }), leaf({ id: c })),
        activeId: b,
        shown: [a, b, c],
      },
      { tree: null, activeId: a, shown: [a, b, c] },
      { tree: row(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b, c] },
      { tree: null, activeId: a, shown: [a, b, c] },
    ];
    for (const step of steps) {
      await act(async () => {
        view.rerender(viewOf(step));
      });
      expect(screen.getByTestId(`probe-${a}`)).toBe(scroller);
      expect(scroller.scrollTop).toBe(120);
    }

    expect(probeLog.mounts[a]).toBe(1);
    expect(probeLog.unmounts[a] ?? 0).toBe(0);
    expect(probeLog.mounts[b]).toBe(1);
    expect(probeLog.mounts[c]).toBe(1);
    expect(probeLog.unmounts[b] ?? 0).toBe(0);
    expect(probeLog.unmounts[c] ?? 0).toBe(0);
  });
});

type ToolParams = {
  readonly key: string;
};

const tool = ({ key }: ToolParams): PaneNode => ({ kind: 'tool', key });

describe('StageSurfaces tool leaf', () => {
  it('draws the tool in its own cell between two sessions', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    const tree = row(leaf({ id: a }), tool({ key: 'terminal' }), leaf({ id: b }));
    render(viewOf({ tree, activeId: a, shown: [a, b] }));
    await screen.findByTestId('tool-terminal');

    const guest = document.querySelector<HTMLElement>('[data-pane-guest="terminal"]');
    expect(guest).not.toBeNull();
    expect(document.querySelectorAll('[data-pane-cell]')).toHaveLength(2);
    const expected = paneRectsOf({ tree, width: WIDTH, height: HEIGHT }).find(
      (rect) => rect.id === 'terminal',
    );
    expect(parseFloat(guest?.style.left ?? '')).toBeCloseTo(expected?.x ?? -1, 2);
    expect(parseFloat(guest?.style.width ?? '')).toBeCloseTo(expected?.width ?? -1, 2);
  });

  it('keeps the tool mounted while it moves, resizes and the sessions around it change', async () => {
    const [a, b, c] = ids;
    if (a === undefined || b === undefined || c === undefined) {
      throw new Error('the board seed needs three sessions');
    }
    const view = render(
      viewOf({
        tree: row(leaf({ id: a }), tool({ key: 'terminal' }), leaf({ id: b })),
        activeId: a,
        shown: [a, b, c],
      }),
    );
    const mounted = await screen.findByTestId('tool-terminal');

    const steps: ReadonlyArray<ViewParams> = [
      {
        tree: row(tool({ key: 'terminal' }), leaf({ id: a }), leaf({ id: b })),
        activeId: a,
        shown: [a, b, c],
      },
      {
        tree: column(leaf({ id: a }), tool({ key: 'terminal' })),
        activeId: a,
        shown: [a, b, c],
      },
      {
        tree: split({
          axis: 'row',
          children: [leaf({ id: b }), tool({ key: 'terminal' }), leaf({ id: c })],
          weights: [0.3, 0.3, 0.4],
        }),
        activeId: b,
        shown: [a, b, c],
      },
    ];
    for (const step of steps) {
      await act(async () => {
        view.rerender(viewOf(step));
      });
      expect(screen.getByTestId('tool-terminal')).toBe(mounted);
    }

    expect(probeLog.mounts['tool-terminal']).toBe(1);
    expect(probeLog.unmounts['tool-terminal'] ?? 0).toBe(0);
    expect(probeLog.unmounts[a] ?? 0).toBe(0);
  });

  it('draws a guest only when the stage has cells', async () => {
    const [a] = ids;
    if (a === undefined) {
      throw new Error('the board seed needs a session');
    }
    render(viewOf({ tree: null, activeId: a, shown: [a] }));
    await screen.findByTestId(`probe-${a}`);

    expect(document.querySelector('[data-pane-guest]')).toBeNull();
  });
});

describe('StageSurfaces sheets', () => {
  it('marks the wrapper as cell-owned and gives each pane its own group with two sessions', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    render(viewOf({ tree: row(leaf({ id: a }), leaf({ id: b })), activeId: a, shown: [a, b] }));
    await screen.findAllByRole('group');

    expect(document.querySelectorAll('[data-stage-cells]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-pane-cell]')).toHaveLength(2);
    expect(screen.getAllByRole('group')).toHaveLength(2);
  });

  it('leaves the wrapper unmarked with one session', async () => {
    const [a] = ids;
    if (a === undefined) {
      throw new Error('the board seed needs a session');
    }
    render(viewOf({ tree: null, activeId: a, shown: [a] }));
    await screen.findByTestId(`probe-${a}`);

    expect(document.querySelector('[data-stage-cells]')).toBeNull();
    expect(document.querySelector('[data-pane-cell]')).toBeNull();
    expect(document.querySelector('[data-pane-solo]')).not.toBeNull();
  });
});

type WidthParams = {
  readonly width: number;
};

const widthIs = ({ width }: WidthParams): void => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: width,
    bottom: HEIGHT,
    width,
    height: HEIGHT,
    toJSON: () => ({}),
  }));
};

const shownIds = (): ReadonlyArray<string | null> =>
  Array.from(document.querySelectorAll('[data-pane-cell]')).map((cell) =>
    cell.getAttribute('data-pane-cell'),
  );

describe('StageSurfaces room', () => {
  it('shows the focused cell alone while the saved tree does not fit, and both when the room is back', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    const observers = installFakeResizeObserver();
    widthIs({ width: 700 });
    const tree = row(leaf({ id: a }), leaf({ id: b }));
    const view = render(viewOf({ tree, activeId: b, shown: [a, b] }));
    await screen.findByTestId(`probe-${b}`);
    const resizeTo = async ({ width }: WidthParams) => {
      widthIs({ width });
      await act(async () => observers.resizeAll());
    };

    expect(shownIds()).toEqual([b]);
    expect(boxOf(b).width).toBe(700);

    await resizeTo({ width: 820 });
    expect(shownIds()).toEqual([b]);

    await resizeTo({ width: 900 });
    expect(shownIds()).toEqual([a, b]);

    await resizeTo({ width: 810 });
    expect(shownIds()).toEqual([a, b]);

    await resizeTo({ width: 700 });
    expect(shownIds()).toEqual([b]);

    view.rerender(viewOf({ tree, activeId: a, shown: [a, b] }));
    expect(shownIds()).toEqual([a]);
    expect(probeLog.mounts[a]).toBe(1);
    expect(probeLog.mounts[b]).toBe(1);
    expect(probeLog.unmounts[a] ?? 0).toBe(0);
    expect(probeLog.unmounts[b] ?? 0).toBe(0);
  });
});

describe('StageSurfaces gutter drag', () => {
  it('moves the cells and the gutter by style and renders no surface per move', async () => {
    const [a, b] = ids;
    if (a === undefined || b === undefined) {
      throw new Error('the board seed needs two sessions');
    }
    const tree = row(leaf({ id: a }), leaf({ id: b }));
    render(viewOf({ tree, activeId: a, shown: [a, b] }));
    await screen.findByTestId(`probe-${a}`);
    const handle = screen.getByRole('separator', { name: 'Resize the two sides' });
    const gutter = document.querySelector<HTMLElement>('[data-pane-gutter]');
    const rendersBefore = { a: probeLog.renders[a], b: probeLog.renders[b] };
    const widthBefore = boxOf(a).width;
    const gutterBefore = gutter?.style.left;

    fireEvent.mouseDown(handle, { button: 0, clientX: 700 });
    for (let step = 1; step <= 30; step += 1) {
      fireEvent.mouseMove(window, { clientX: 700 + step * 4 });
    }

    expect(boxOf(a).width).toBeGreaterThan(widthBefore);
    expect(gutter?.style.left).not.toBe(gutterBefore);
    expect(boxOf(a).width + boxOf(b).width).toBeLessThan(WIDTH);
    expect({ a: probeLog.renders[a], b: probeLog.renders[b] }).toEqual(rendersBefore);
    fireEvent.mouseUp(window);
  });
});
