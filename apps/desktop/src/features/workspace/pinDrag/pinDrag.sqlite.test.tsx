// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { paneDragStore, paneDropRegistry, type PaneDropTarget } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { seedSessionMarks } from '../../../app/components/MockScene/scenes/testing/sessionMarksSeed';
import { ToastProvider } from '../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import { OpenSessions } from '../components/OpenSessions';
import { PinnedSessions } from '../components/PinnedSessions';
import { PinDropGhost } from './PinDropGhost';
import { pinDragStore } from './pinDragStore';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });

const SIDEBAR = new DOMRect(0, 0, 232, 800);
const PINNED_TOP_PX = 100;
const HEADING_PX = 28;
const PITCH_PX = 34;
const SESSIONS_BOTTOM_PX = 610;
const STAGE_POINT = { x: 600, y: 300 };

type BoxParams = {
  readonly element: Element;
};

const listOf = ({ element }: BoxParams): ReadonlyArray<Element> =>
  Array.from(element.querySelectorAll('[data-row], [data-pin-empty]'));

const boxOf = ({ element }: BoxParams): DOMRect => {
  if (element.hasAttribute('data-shell-rail')) {
    return SIDEBAR;
  }
  const section = element.closest('[data-sidebar-section]');
  if (section === null) {
    return new DOMRect();
  }
  const pinnedSection = document.querySelector('[data-sidebar-section="Pinned"]');
  const pinnedPx =
    pinnedSection === null ? 0 : HEADING_PX + listOf({ element: pinnedSection }).length * PITCH_PX;
  const isPinned = section === pinnedSection;
  const top = isPinned ? PINNED_TOP_PX : PINNED_TOP_PX + pinnedPx;
  const height = isPinned ? pinnedPx : SESSIONS_BOTTOM_PX - top;
  if (element === section) {
    return new DOMRect(0, top, 232, height);
  }
  const listTop = top + HEADING_PX;
  const index = listOf({ element: section }).indexOf(element);
  return index === -1
    ? new DOMRect(8, listTop, 216, height - HEADING_PX)
    : new DOMRect(8, listTop + index * PITCH_PX, 216, 32);
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const sessionsOf = () =>
  [LEDGER, NOTIFY, PAYMENTS].map((id) =>
    buildStorySession({ id, workspaceId: HARBORLINE, goal: id }),
  );

let onStageDrop = vi.fn((): boolean => true);
let unregister: (() => void) | null = null;

const stageTarget = (): PaneDropTarget => ({
  cells: () => [{ id: 'other', rect: { x: 300, y: 0, width: 600, height: 600 } }],
  stage: () => ({ x: 300, y: 0, width: 600, height: 600 }),
  judge: () => ({ isAllowed: true, label: 'Open beside' }),
  landing: () => null,
  element: () => null,
  onDrop: onStageDrop,
});

beforeEach(async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return boxOf({ element: this });
  });
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    Object.assign(new EventTarget(), {
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    }),
  );
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  await resetStoryStore();
  localStorage.clear();
  seedSessionMarks();
  stubStoryInvoke({ workflows_for_session: () => [], worktree_orphans: () => [] });
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = sessionsOf();
  for (const session of sessions) {
    await insertSession(db, session);
  }
  useAppStore.setState({
    sessions,
    currentWorkspaceId: HARBORLINE,
    currentSessionId: null,
    boardReady: true,
    sessionPins: {},
    undoStack: [],
    undoNotices: [],
  });
  onStageDrop = vi.fn((): boolean => true);
  unregister = paneDropRegistry.register({ target: stageTarget() });
});

afterEach(() => {
  cleanup();
  unregister?.();
  unregister = null;
  vi.restoreAllMocks();
  paneDragStore.set({ view: null });
  pinDragStore.set({ view: null });
});

const pin = async (ids: ReadonlyArray<SessionId>): Promise<void> => {
  for (const id of ids) {
    await useAppStore.getState().pinSession(id);
  }
};

const mountSidebar = () =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <nav data-shell-rail="sidebar">
          <PinnedSessions workspaceId={HARBORLINE} isInSession={false} />
          <OpenSessions workspaceId={HARBORLINE} isInSession={false} />
        </nav>
        <PinDropGhost />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

const rowOf = (id: SessionId): HTMLElement => {
  const row = document.querySelector<HTMLElement>(`[data-row="${id}"]`);
  if (row === null) {
    throw new Error(`the sidebar draws no row for ${id}`);
  }
  return row;
};

const pinned = (): ReadonlyArray<string> =>
  (useAppStore.getState().sessionPins[HARBORLINE] ?? []).map((entry) => entry.id);

const stored = async (): Promise<ReadonlyArray<string>> => {
  const rows = await rowsOf<{ value: string }>({
    sql: "SELECT value FROM workspace_values WHERE key = 'sessions.pinned'",
  });
  const value = rows[0]?.value;
  return value === undefined
    ? []
    : JSON.parse(value).map((entry: { readonly id: string }) => entry.id);
};

type PointParams = {
  readonly x: number;
  readonly y: number;
};

const press = ({ id, x, y }: PointParams & { readonly id: SessionId }): void => {
  fireEvent.pointerDown(rowOf(id), { button: 0, clientX: x, clientY: y, pointerId: 1 });
  act(() => {
    fireEvent.pointerMove(window, { buttons: 1, clientX: x + 6, clientY: y, pointerId: 1 });
  });
};

const moveTo = ({ x, y }: PointParams): void => {
  act(() => {
    fireEvent.pointerMove(window, { buttons: 1, clientX: x, clientY: y, pointerId: 1 });
  });
};

const release = async ({ x, y }: PointParams): Promise<void> => {
  await act(async () => {
    fireEvent.pointerUp(window, { clientX: x, clientY: y, pointerId: 1 });
    await Promise.resolve();
  });
};

const dragRow = async ({
  id,
  to,
}: {
  readonly id: SessionId;
  readonly to: PointParams;
}): Promise<void> => {
  const box = rowOf(id).getBoundingClientRect();
  press({ id, x: box.x + 20, y: box.y + 16 });
  moveTo(to);
  await release(to);
};

const shownPins = (): ReadonlyArray<string | null> =>
  Array.from(document.querySelectorAll('[data-session-row="pinned"]')).map((row) =>
    row.getAttribute('data-row'),
  );

const slot = (): Element | null => document.querySelector('[data-session-row][data-row-slot]');

const lifted = (): Element | null => document.querySelector('[data-row-lift]');

const word = (): string | null =>
  document.querySelector('[data-row-lift-word]')?.textContent ?? null;

describe('dragging a sidebar session onto Pinned', () => {
  it('leaves the pins alone when the system cancels the pointer', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 180 });
    expect(shownPins()).toEqual([LEDGER, PAYMENTS, NOTIFY]);

    await act(async () => {
      fireEvent.pointerCancel(window, { clientX: 100, clientY: 180, pointerId: 1 });
      await Promise.resolve();
    });

    expect(slot()).toBeNull();
    expect(shownPins()).toEqual([LEDGER, NOTIFY]);
    expect(pinDragStore.get()).toBeNull();
    expect(pinned()).toEqual([LEDGER, NOTIFY]);
    expect(await stored()).toEqual([LEDGER, NOTIFY]);
  });

  it('opens the place it will take while it hovers and pins it there', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });

    moveTo({ x: 100, y: 180 });

    expect(shownPins()).toEqual([LEDGER, PAYMENTS, NOTIFY]);
    expect(slot()).toBe(rowOf(PAYMENTS));
    expect(lifted()?.textContent).toContain(PAYMENTS);
    expect(word()).toBe('Pin');
    expect(document.querySelector('[data-drop-mark], [data-drop-chip]')).toBeNull();
    expect(paneDragStore.get()).toBeNull();
    await release({ x: 100, y: 180 });
    await waitFor(() => expect(pinned()).toEqual([LEDGER, PAYMENTS, NOTIFY]));
    expect(await stored()).toEqual([LEDGER, PAYMENTS, NOTIFY]);
    expect(onStageDrop).not.toHaveBeenCalled();
    expect(slot()).toBeNull();
    expect(lifted()).toBeNull();
  });

  it('pins it at the end when it drops under the last pin', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();

    await dragRow({ id: PAYMENTS, to: { x: 100, y: 215 } });

    await waitFor(() => expect(pinned()).toEqual([LEDGER, NOTIFY, PAYMENTS]));
  });

  it('pins the first session when Pinned is empty and shows the section while it drags', async () => {
    mountSidebar();
    expect(document.querySelector('[data-sidebar-section="Pinned"]')).toBeNull();
    const box = rowOf(PAYMENTS).getBoundingClientRect();

    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    expect(document.querySelector('[data-sidebar-section="Pinned"]')).not.toBeNull();
    moveTo({ x: 100, y: 150 });
    expect(shownPins()).toEqual([PAYMENTS]);
    await release({ x: 100, y: 150 });

    await waitFor(() => expect(pinned()).toEqual([PAYMENTS]));
    expect(document.querySelector('[data-pin-empty]')).toBeNull();
  });

  it('reorders inside Pinned', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();

    await dragRow({ id: NOTIFY, to: { x: 100, y: 120 } });

    await waitFor(() => expect(pinned()).toEqual([NOTIFY, LEDGER]));
    expect(await stored()).toEqual([NOTIFY, LEDGER]);
  });

  it('unpins it when it drops below the Pinned line', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();

    await dragRow({ id: LEDGER, to: { x: 100, y: 300 } });

    await waitFor(() => expect(pinned()).toEqual([NOTIFY]));
    expect(await stored()).toEqual([NOTIFY]);
    expect(onStageDrop).not.toHaveBeenCalled();
  });

  it('writes nothing when it drops on its own place or on the sidebar header', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    const before = await stored();

    await dragRow({ id: LEDGER, to: { x: 100, y: 140 } });
    await dragRow({ id: PAYMENTS, to: { x: 100, y: 40 } });

    expect(pinned()).toEqual(before);
    expect(useAppStore.getState().undoStack).toEqual([]);
    expect(onStageDrop).not.toHaveBeenCalled();
  });

  it('keeps opening beside when the pointer leaves the sidebar', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });

    moveTo(STAGE_POINT);

    expect(paneDragStore.get()).not.toBeNull();
    expect(shownPins()).toEqual([LEDGER]);
    expect(slot()).toBe(rowOf(PAYMENTS));
    expect(lifted()?.getAttribute('data-row-lift')).toBe('hidden');
    await release(STAGE_POINT);
    expect(onStageDrop).toHaveBeenCalledTimes(1);
    expect(pinned()).toEqual([LEDGER]);
  });

  it('lets the sidebar win again when the pointer comes back', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo(STAGE_POINT);

    moveTo({ x: 100, y: 190 });

    expect(paneDragStore.get()).toBeNull();
    expect(shownPins()).toEqual([LEDGER, PAYMENTS]);
    await release({ x: 100, y: 190 });
    await waitFor(() => expect(pinned()).toEqual([LEDGER, PAYMENTS]));
    expect(onStageDrop).not.toHaveBeenCalled();
  });

  it('cancels with Escape and writes nothing', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 190 });

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await release({ x: 100, y: 190 });

    expect(pinDragStore.get()).toBeNull();
    expect(slot()).toBeNull();
    expect(shownPins()).toEqual([LEDGER]);
    expect(pinned()).toEqual([LEDGER]);
    expect(onStageDrop).not.toHaveBeenCalled();
  });

  it('opens nothing when the pointer lets go over the row after Escape', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 190 });

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await Promise.resolve();
    });
    act(() => {
      fireEvent.pointerUp(window, { clientX: 100, clientY: 190, pointerId: 1 });
      fireEvent.click(rowOf(PAYMENTS));
    });

    expect(pinDragStore.get()).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('pins nothing when the session is deleted while it is dragged', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 190 });
    act(() =>
      useAppStore.setState((state) => ({
        sessions: state.sessions.filter(({ id }) => id !== PAYMENTS),
      })),
    );
    await release({ x: 100, y: 190 });

    await waitFor(() => expect(pinDragStore.get()).toBeNull());
    expect(pinned()).toEqual([LEDGER]);
    expect(await stored()).toEqual([LEDGER]);
  });

  it('does not select the row it dragged', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));

    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 190 });
    await act(async () => {
      fireEvent.pointerUp(window, { clientX: 100, clientY: 190, pointerId: 1 });
      fireEvent.click(rowOf(PAYMENTS));
      await Promise.resolve();
    });

    expect(navigate).not.toHaveBeenCalled();
  });

  it('keeps a click a click when the pointer slips a little', async () => {
    mountSidebar();
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));
    const box = rowOf(PAYMENTS).getBoundingClientRect();

    fireEvent.pointerDown(rowOf(PAYMENTS), { button: 0, clientX: 30, clientY: box.y + 16 });
    act(() => {
      fireEvent.pointerMove(window, { buttons: 1, clientX: 32, clientY: box.y + 17 });
    });
    expect(pinDragStore.get()).toBeNull();
    fireEvent.pointerUp(window, { clientX: 32, clientY: box.y + 17 });
    fireEvent.click(rowOf(PAYMENTS));

    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('does not pin a row that barely left its place while Pinned opens under it', async () => {
    mountSidebar();
    const first = document.querySelector('[data-session-row="open"]');
    const id = brandId<SessionId>({ value: first?.getAttribute('data-row') ?? '' });
    const box = rowOf(id).getBoundingClientRect();
    press({ id, x: box.x + 20, y: box.y + 16 });

    expect(word()).toBeNull();
    await release({ x: box.x + 26, y: box.y + 16 });

    expect(pinned()).toEqual([]);
    expect(document.querySelector('[data-sidebar-section="Pinned"]')).toBeNull();
  });

  it('says Unpin over Sessions and opens the place there', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    const box = rowOf(LEDGER).getBoundingClientRect();
    press({ id: LEDGER, x: box.x + 20, y: box.y + 16 });

    moveTo({ x: 100, y: 300 });

    expect(word()).toBe('Unpin');
    expect(shownPins()).toEqual([NOTIFY]);
    expect(slot()?.getAttribute('data-session-row')).toBe('open');
  });

  it('goes back to its place where nothing can take it', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 190 });

    moveTo({ x: 100, y: 40 });

    expect(word()).toBeNull();
    expect(document.querySelector('[data-off-place]')).not.toBeNull();
    expect(slot()?.getAttribute('data-session-row')).toBe('open');
  });

  it('keeps the place and the lifted row when a session arrives in the middle', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 180 });
    const row = lifted();

    act(() => {
      useAppStore.setState((state) => ({
        sessions: [
          ...state.sessions,
          buildStorySession({
            id: brandId<SessionId>({ value: 'session-cascadia' }),
            workspaceId: HARBORLINE,
            goal: 'Cascadia',
          }),
        ],
      }));
    });

    expect(document.querySelector('[data-row="session-cascadia"]')).not.toBeNull();
    expect(lifted()).toBe(row);
    expect(shownPins()).toEqual([LEDGER, PAYMENTS, NOTIFY]);
    await release({ x: 100, y: 180 });
    await waitFor(() => expect(pinned()).toEqual([LEDGER, PAYMENTS, NOTIFY]));
  });

  it('tells the sidebar only when the place changes, not on every move', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    press({ id: PAYMENTS, x: box.x + 20, y: box.y + 16 });
    moveTo({ x: 100, y: 180 });
    const listener = vi.fn();
    const unsubscribe = pinDragStore.subscribe({ listener });

    Array.from({ length: 10 }, (_, index) => moveTo({ x: 100 + index, y: 176 + index }));
    unsubscribe();

    expect(listener).not.toHaveBeenCalled();
  });

  it('lifts a row by touch only after a long press', async () => {
    await pin([LEDGER]);
    mountSidebar();
    const box = rowOf(PAYMENTS).getBoundingClientRect();
    const at = { button: 0, clientX: 28, clientY: box.y + 16, pointerType: 'touch' };

    fireEvent.pointerDown(rowOf(PAYMENTS), at);
    act(() => {
      fireEvent.pointerMove(window, { buttons: 1, clientX: 28, clientY: box.y + 30 });
    });
    expect(pinDragStore.get()).toBeNull();
    expect(paneDragStore.get()).toBeNull();
    fireEvent.pointerUp(window, { clientX: 28, clientY: box.y + 30 });

    fireEvent.pointerDown(rowOf(PAYMENTS), at);
    await waitFor(() => expect(lifted()).not.toBeNull());
    moveTo({ x: 100, y: 190 });
    await release({ x: 100, y: 190 });
    await waitFor(() => expect(pinned()).toEqual([LEDGER, PAYMENTS]));
  });

  it('undoes the drop with the undo stack', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    await dragRow({ id: PAYMENTS, to: { x: 100, y: 180 } });
    await waitFor(() => expect(pinned()).toEqual([LEDGER, PAYMENTS, NOTIFY]));

    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    expect(pinned()).toEqual([LEDGER, NOTIFY]);
    expect(await stored()).toEqual([LEDGER, NOTIFY]);
  });

  it('leaves the row where it was when the write fails and says why', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();
    injectDbFault({ match: /UPDATE workspace_values SET value/, message: 'disk full' });

    await dragRow({ id: PAYMENTS, to: { x: 100, y: 180 } });

    await waitFor(async () => {
      const titles = await rowsOf<{ title: string }>({
        sql: "SELECT title FROM notifications WHERE kind = 'error'",
      });
      expect(titles.map((row) => row.title)).toEqual(["Couldn't move the pinned session"]);
    });
    expect(pinned()).toEqual([LEDGER, NOTIFY]);
    expect(await stored()).toEqual([LEDGER, NOTIFY]);
    expect(rowOf(PAYMENTS).getAttribute('data-session-row')).toBe('open');
  });
});

describe('moving a sidebar session by keyboard', () => {
  const keyDown = ({ id, key, isShift = false }: KeyParams): void => {
    act(() => {
      fireEvent.keyDown(rowOf(id), { key, shiftKey: isShift });
    });
  };

  it('lifts with Shift+Enter, steps with the arrows and drops with Enter', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();

    keyDown({ id: PAYMENTS, key: 'Enter', isShift: true });
    expect(pinDragStore.get()?.isKeyboard).toBe(true);
    keyDown({ id: PAYMENTS, key: 'ArrowDown' });
    keyDown({ id: PAYMENTS, key: 'ArrowDown' });
    expect(shownPins()).toEqual([LEDGER, PAYMENTS, NOTIFY]);
    await waitFor(() => expect(document.activeElement).toBe(rowOf(PAYMENTS)));
    expect(lifted()).toBeNull();
    keyDown({ id: PAYMENTS, key: 'Enter' });

    await waitFor(() => expect(pinned()).toEqual([LEDGER, PAYMENTS, NOTIFY]));
    expect(pinDragStore.get()).toBeNull();
  });

  it('offers the unpin place to a pinned session and drops it with Enter', async () => {
    await pin([LEDGER, NOTIFY]);
    mountSidebar();

    keyDown({ id: LEDGER, key: 'Enter', isShift: true });
    keyDown({ id: LEDGER, key: 'ArrowUp' });
    expect(pinDragStore.get()?.hover?.kind).toBe('unpin');
    keyDown({ id: LEDGER, key: 'Enter' });

    await waitFor(() => expect(pinned()).toEqual([NOTIFY]));
  });

  it('cancels with Escape and keeps the pins', async () => {
    await pin([LEDGER]);
    mountSidebar();

    keyDown({ id: PAYMENTS, key: 'Enter', isShift: true });
    keyDown({ id: PAYMENTS, key: 'ArrowDown' });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(pinDragStore.get()).toBeNull();
    expect(shownPins()).toEqual([LEDGER]);
    expect(pinned()).toEqual([LEDGER]);
  });

  it('does not select the session on Shift+Enter', () => {
    mountSidebar();
    const navigate = vi.fn();
    act(() => useAppStore.setState({ navigate }));

    keyDown({ id: PAYMENTS, key: 'Enter', isShift: true });

    expect(navigate).not.toHaveBeenCalled();
  });
});

type KeyParams = {
  readonly id: SessionId;
  readonly key: string;
  readonly isShift?: boolean;
};
