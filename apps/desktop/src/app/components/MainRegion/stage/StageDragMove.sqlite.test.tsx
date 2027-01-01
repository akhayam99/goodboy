// @vitest-environment happy-dom
import { useRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { PaneDropGhost, paneLeavesOf, usePaneDrag } from '@goodboy/ui';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  buildStorySession,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });
const PAYMENTS = brandId<SessionId>({ value: 'session-payments-api' });

const BOXES: Readonly<Record<string, DOMRect>> = {
  [LEDGER]: new DOMRect(0, 0, 400, 800),
  [NOTIFY]: new DOMRect(408, 0, 400, 800),
  [PAYMENTS]: new DOMRect(816, 0, 400, 800),
  stage: new DOMRect(0, 0, 1216, 800),
};

let useAppStore: StoryStore;
let useStageDropTarget: typeof import('../../../hooks/useStageDropTarget').useStageDropTarget;
let StageCellGrip: typeof import('./StageCellGrip').StageCellGrip;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ useStageDropTarget } = await import('../../../hooks/useStageDropTarget'));
  ({ StageCellGrip } = await import('./StageCellGrip'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const key = this.getAttribute('data-pane-cell') ?? 'stage';
    return BOXES[key] ?? BOXES.stage ?? new DOMRect();
  });
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: HARBORLINE, name: 'Harborline', slug: 'harborline' }),
  });
  const sessions = [LEDGER, NOTIFY, PAYMENTS].map((id) =>
    buildStorySession({ id, workspaceId: HARBORLINE, goal: id }),
  );
  for (const session of sessions) {
    await insertSession(db, session);
  }
  useAppStore.setState({
    sessions,
    currentWorkspaceId: HARBORLINE,
    currentSessionId: LEDGER,
    shellStage: {},
    shellStageNotice: {},
    undoStack: [],
  });
  for (const [anchorId, sessionId] of [
    [LEDGER, NOTIFY],
    [NOTIFY, PAYMENTS],
  ] as const) {
    await useAppStore.getState().openBesideOnStage({
      workspaceId: HARBORLINE,
      anchorId,
      viewId: sessionId,
      side: 'right',
      title: '',
    });
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Harness = () => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const drag = usePaneDrag();
  useStageDropTarget({ rootRef });
  return (
    <>
      <div ref={rootRef} data-main-stage="">
        <div data-stage-surfaces="">
          {[LEDGER, NOTIFY, PAYMENTS].map((id) => (
            <div
              key={id}
              data-pane-cell={id}
              style={{ left: BOXES[id]?.x, top: 0, width: 400, height: 800 }}
            >
              <button
                type="button"
                data-grab={id}
                onPointerDown={(event) => drag.start({ event, id, title: id })}
              >
                grab
              </button>
            </div>
          ))}
        </div>
      </div>
      <PaneDropGhost />
    </>
  );
};

const idsOnStage = (): ReadonlyArray<string> =>
  paneLeavesOf({ tree: useAppStore.getState().shellStage[HARBORLINE] ?? null }).map(
    (leaf) => leaf.id,
  );

const cellOf = (id: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-pane-cell="${id}"]`);
  if (element === null) {
    throw new Error(`cell ${id} missing`);
  }
  return element;
};

type PointParams = {
  readonly x: number;
  readonly y: number;
};

const grab = ({ id }: { readonly id: string }): void => {
  const button = document.querySelector(`[data-grab="${id}"]`);
  if (button === null) {
    throw new Error('grab missing');
  }
  fireEvent.pointerDown(button, { button: 0, buttons: 1, clientX: 20, clientY: 20, pointerId: 1 });
};

const moveTo = ({ x, y }: PointParams): void => {
  act(() => {
    fireEvent.pointerMove(window, { buttons: 1, clientX: x, clientY: y, pointerId: 1 });
  });
};

const release = ({ x, y }: PointParams): void => {
  act(() => {
    fireEvent.pointerUp(window, { button: 0, clientX: x, clientY: y, pointerId: 1 });
  });
};

const BOTTOM_SLOT_OF_PAYMENTS = { x: 1016, y: 756 };
const MIDDLE_OF_NOTIFY = { x: 608, y: 400 };

describe('dragging a placed cell on the stage', () => {
  it('opens room where the pointer is, and lands the cell there on release', async () => {
    render(<Harness />);
    grab({ id: LEDGER });
    moveTo(BOTTOM_SLOT_OF_PAYMENTS);

    await waitFor(() => expect(cellOf(LEDGER).style.transform).not.toBe(''));
    expect(document.querySelector('[data-drop-mark="landing"]')).toBeNull();
    expect(cellOf(PAYMENTS).style.height).toBe('396px');
    expect(cellOf(NOTIFY).style.transform).not.toBe('');
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);

    release(BOTTOM_SLOT_OF_PAYMENTS);

    await waitFor(() => expect(idsOnStage()).toEqual([NOTIFY, PAYMENTS, LEDGER]));
    await waitFor(() => expect(document.querySelector('[data-pane-drop]')).toBeNull());
    expect(cellOf(NOTIFY).style.transform).toBe('');
  });

  it('swaps with the cell under the pointer', async () => {
    render(<Harness />);
    grab({ id: LEDGER });
    moveTo(MIDDLE_OF_NOTIFY);

    await waitFor(() =>
      expect(document.querySelector('[data-drop-mark="replace"]')).not.toBeNull(),
    );
    expect(cellOf(NOTIFY).style.transform).toBe('translate(-408px, 0px)');

    release(MIDDLE_OF_NOTIFY);

    await waitFor(() => expect(idsOnStage()).toEqual([NOTIFY, LEDGER, PAYMENTS]));
  });

  it('restores every cell on Escape and writes nothing', async () => {
    const before = useAppStore.getState().shellStage[HARBORLINE];
    render(<Harness />);
    grab({ id: LEDGER });
    moveTo(BOTTOM_SLOT_OF_PAYMENTS);
    await waitFor(() => expect(cellOf(NOTIFY).style.transform).not.toBe(''));

    act(() => {
      fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    });

    await waitFor(() => expect(document.querySelector('[data-pane-drop]')).toBeNull());
    expect(cellOf(NOTIFY).style.transform).toBe('');
    expect(cellOf(PAYMENTS).style.height).toBe('800px');
    expect(useAppStore.getState().shellStage[HARBORLINE]).toBe(before);
  });

  it('restores every cell when the pointer leaves the stage', async () => {
    render(<Harness />);
    grab({ id: LEDGER });
    moveTo(BOTTOM_SLOT_OF_PAYMENTS);
    await waitFor(() => expect(cellOf(NOTIFY).style.transform).not.toBe(''));

    moveTo({ x: 1600, y: 400 });

    await waitFor(() => expect(cellOf(NOTIFY).style.transform).toBe(''));
    expect(
      document.querySelector('[data-drop-mark="landing"], [data-drop-mark="replace"]'),
    ).toBeNull();
  });

  it('offers thin bars on the other cells, never on the dragged one', async () => {
    render(<Harness />);
    grab({ id: LEDGER });
    moveTo({ x: 440, y: 400 });

    await waitFor(() =>
      expect(document.querySelectorAll('[data-drop-mark="edge"]').length).toBeGreaterThan(0),
    );
    const bars = Array.from(document.querySelectorAll<HTMLElement>('[data-drop-mark="edge"]'));
    expect(bars.every((bar) => Number.parseFloat(bar.style.left) > 400)).toBe(true);
    expect(
      bars.every(
        (bar) =>
          Math.min(Number.parseFloat(bar.style.width), Number.parseFloat(bar.style.height)) <= 3,
      ),
    ).toBe(true);
  });

  it('swaps a cell with the arrow keys, ignores the focus shortcuts, and undoes with the keyboard', async () => {
    const view = render(
      <StageCellGrip
        workspaceId={HARBORLINE}
        viewId={LEDGER}
        title="ledger-core"
        isShown
        onDragStart={() => undefined}
        onLift={() => undefined}
      />,
    );
    const grip = view.getByRole('button', { name: 'Move ledger-core' });

    await act(async () => {
      fireEvent.keyDown(grip, { key: 'ArrowRight', metaKey: true, altKey: true });
    });
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);

    fireEvent.keyDown(grip, { key: 'ArrowRight' });
    await waitFor(() => expect(idsOnStage()).toEqual([NOTIFY, LEDGER, PAYMENTS]));

    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });
    await waitFor(() => expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]));
  });
});
