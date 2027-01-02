// @vitest-environment happy-dom
import { useRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { insertSession, insertWorkspace } from '@goodboy/db';
import { PaneDropGhost, paneDragStore, paneLeavesOf, usePaneDrag } from '@goodboy/ui';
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
const CONFLICT = 'The panes changed since. Undo the latest change first.';
const MAX_STEPS = 24;

const BOXES: Readonly<Record<string, DOMRect>> = {
  [LEDGER]: new DOMRect(0, 0, 400, 800),
  [NOTIFY]: new DOMRect(408, 0, 400, 800),
  [PAYMENTS]: new DOMRect(816, 0, 400, 800),
  stage: new DOMRect(0, 0, 1216, 800),
};

let useAppStore: StoryStore;
let useStageDropTarget: typeof import('../../../hooks/useStageDropTarget').useStageDropTarget;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ useStageDropTarget } = await import('../../../hooks/useStageDropTarget'));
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
    undoNotices: [],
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
  paneDragStore.set({ view: null });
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
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    drag.lift({ element: event.currentTarget, id, title: id });
                  }
                }}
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

const headOf = (id: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-grab="${id}"]`);
  if (element === null) {
    throw new Error('head missing');
  }
  return element;
};

let liftedId: string = LEDGER;

const lift = ({ id }: { readonly id: string }): void => {
  liftedId = id;
  const head = headOf(id);
  head.focus();
  fireEvent.keyDown(head, { key: 'Enter' });
};

const press = ({ key }: { readonly key: string }): void => {
  act(() => {
    fireEvent.keyDown(headOf(liftedId), { key });
  });
};

const tabUntil = ({ mark }: { readonly mark: 'edge' | 'replace' }): void => {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    press({ key: 'Tab' });
    const isReached =
      mark === 'edge'
        ? paneDragStore.get()?.zone?.kind === 'edge' &&
          document.querySelector<HTMLElement>(`[data-pane-cell="${liftedId}"]`)?.style.transform !==
            ''
        : document.querySelector('[data-drop-mark="replace"]') !== null;
    if (isReached) {
      return;
    }
  }
  throw new Error(`no ${mark} target reached`);
};

const drop = async (): Promise<void> => {
  await act(async () => {
    fireEvent.keyDown(headOf(liftedId), { key: 'Enter' });
  });
};

describe('moving a stage cell with the keyboard', () => {
  it('lifts a cell, walks to a swap and drops it, and Cmd+Z puts it back', async () => {
    render(<Harness />);
    lift({ id: LEDGER });
    await waitFor(() => expect(document.querySelector('[data-pane-drop]')).not.toBeNull());

    tabUntil({ mark: 'replace' });
    await drop();

    await waitFor(() => expect(idsOnStage()).not.toEqual([LEDGER, NOTIFY, PAYMENTS]));
    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);
  });

  it('walks to a place beside a cell and Cmd+Z puts it back', async () => {
    render(<Harness />);
    lift({ id: LEDGER });

    tabUntil({ mark: 'edge' });
    const zone = paneDragStore.get()?.zone ?? null;
    expect(zone?.kind).toBe('edge');
    await drop();

    await waitFor(() => expect(paneDragStore.get()).toBeNull());
    await waitFor(() => expect(useAppStore.getState().undoStack.length).toBeGreaterThan(0));
    expect(await useAppStore.getState().undoLastOperation({})).toBe(true);
    expect(idsOnStage()).toEqual([LEDGER, NOTIFY, PAYMENTS]);
  });

  it('refuses the undo with a sentence when the panes changed meanwhile', async () => {
    render(<Harness />);
    lift({ id: LEDGER });
    tabUntil({ mark: 'replace' });
    await drop();
    await waitFor(() => expect(useAppStore.getState().undoStack.length).toBeGreaterThan(0));
    const entryId = useAppStore.getState().undoStack.at(-1)?.id;
    await useAppStore.getState().closeStageCell({
      workspaceId: HARBORLINE,
      viewId: PAYMENTS,
      title: 'Payments API',
    });

    expect(await useAppStore.getState().undoLastOperation({ id: entryId })).toBe(false);
    expect(useAppStore.getState().undoNotices.map((notice) => notice.toast.message)).toContain(
      CONFLICT,
    );
  });

  it('cancels on Escape, writes nothing and returns the focus to the head', async () => {
    const before = useAppStore.getState().shellStage[HARBORLINE];
    render(<Harness />);
    lift({ id: NOTIFY });
    press({ key: 'Tab' });
    headOf(PAYMENTS).focus();

    press({ key: 'Escape' });

    await waitFor(() => expect(document.querySelector('[data-pane-drop]')).toBeNull());
    expect(document.activeElement).toBe(headOf(NOTIFY));
    expect(useAppStore.getState().shellStage[HARBORLINE]).toBe(before);
  });
});
