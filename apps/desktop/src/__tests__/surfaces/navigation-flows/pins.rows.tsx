import { expect } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { openSessionBeside } from '../../../shared/navigation/openSessionBeside';
import {
  type BridgeArgs,
  type Row,
  WAIT,
  bridge,
  openPalette,
  pressBoardKey,
  settle,
  useAppStore,
} from './harness';

const stored = new Map<string, string>();

let targetId = '';

let orderBefore: ReadonlyArray<string> = [];

let isMountlessArchive = false;

export const resetPinsBridge = (): void => {
  stored.clear();
  isMountlessArchive = false;
};

const PINS_KEY = 'sessions.pinned';

const STAGE_KEY = 'shell.stage';

type SlotParams = {
  readonly workspaceId: unknown;
  readonly key: unknown;
};

const pinsSlot = ({ workspaceId, key }: SlotParams) =>
  typeof workspaceId === 'string' && (key === PINS_KEY || key === STAGE_KEY)
    ? `${key}|${workspaceId}`
    : null;

const sessionIdsInStore = (): ReadonlyArray<{ readonly id: string }> => {
  const state = useAppStore.getState();
  return [...state.sessions, ...Object.values(state.archivedSessions).flat()].map((session) => ({
    id: session.id,
  }));
};

export const pinsBridge = (command: string, args?: BridgeArgs): Promise<unknown> => {
  const sql = args?.sql ?? '';
  const params = args?.params ?? [];
  const selectedSlot = pinsSlot({ workspaceId: params[0], key: params[1] });
  if (
    command === 'db_select' &&
    /FROM workspace_values WHERE workspace_id = \? AND key = \?/.test(sql) &&
    selectedSlot !== null
  ) {
    const value = stored.get(selectedSlot);
    return Promise.resolve(value === undefined ? [] : [{ value }]);
  }
  if (
    command === 'db_select' &&
    /FROM sessions WHERE workspace_id = \? AND deleted_at IS NULL/.test(sql)
  ) {
    return Promise.resolve(sessionIdsInStore());
  }
  if (command === 'db_execute' && /INSERT INTO workspace_values[\s\S]*DO NOTHING/.test(sql)) {
    const [workspaceId, key, value] = params;
    const slot = pinsSlot({ workspaceId, key });
    if (slot === null || typeof value !== 'string' || stored.has(slot)) {
      return Promise.resolve({ rowsAffected: 0 });
    }
    stored.set(slot, value);
    return Promise.resolve({ rowsAffected: 1 });
  }
  if (command === 'db_execute' && /UPDATE workspace_values SET value = \?/.test(sql)) {
    const [value, , workspaceId, key, expected] = params;
    const slot = pinsSlot({ workspaceId, key });
    if (slot === null || typeof value !== 'string' || stored.get(slot) !== expected) {
      return Promise.resolve({ rowsAffected: 0 });
    }
    stored.set(slot, value);
    return Promise.resolve({ rowsAffected: 1 });
  }
  if (
    command === 'db_select' &&
    isMountlessArchive &&
    /FROM session_worktrees WHERE session_id = \?/.test(sql)
  ) {
    return Promise.resolve([]);
  }
  if (command === 'browser_session_close') {
    return Promise.resolve({ closed: 0, failed: [] });
  }
  if (command === 'browser_session_tab_rows_delete') {
    return Promise.resolve(0);
  }
  return bridge(command, args);
};

const sidebar = (): HTMLElement => {
  const rail = document.querySelector<HTMLElement>('nav[data-shell-rail]');
  if (rail === null) {
    throw new Error('the sidebar is not on screen');
  }
  return rail;
};

const idOfRow = (row: Element): string => {
  const text = row.textContent ?? '';
  const session = useAppStore
    .getState()
    .sessions.filter((candidate) => text.startsWith(candidate.goal))
    .sort((a, b) => b.goal.length - a.goal.length)[0];
  return session?.id ?? '';
};

const rowIds = (): ReadonlyArray<string> =>
  Array.from(sidebar().querySelectorAll('[data-session-row]'), idOfRow);

const cardOf = (sessionId: string): HTMLElement => {
  const card = document.querySelector<HTMLElement>(`article[data-select-id="${sessionId}"]`);
  if (card === null) {
    throw new Error(`no card for ${sessionId} on the Board`);
  }
  return card;
};

const onBoard = async (): Promise<void> => {
  if (document.querySelector('article[data-select-id]') !== null) {
    return;
  }
  await pressBoardKey();
};

const pinnedIds = (): ReadonlyArray<string> => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId as WorkspaceId;
  return (state.sessionPins[workspaceId] ?? []).map((pin) => pin.id);
};

const otherSessionId = (current: SessionId): string => {
  const others = useAppStore
    .getState()
    .sessions.filter((session) => session.id !== current && session.state.kind === 'idle')
    .map((session) => session.id);
  const last = others.at(-1);
  expect(last).toBeDefined();
  return last as string;
};

const chooseFromRowMenu = async ({
  sessionId,
  label,
}: {
  readonly sessionId: string;
  readonly label: RegExp | string;
}): Promise<void> => {
  await onBoard();
  fireEvent.contextMenu(cardOf(sessionId));
  const item = await screen.findByRole('menuitem', { name: label }, WAIT);
  fireEvent.click(item);
  await settle();
};

const expectPinnedOnTop = async ({ sessionId }: { readonly sessionId: string }): Promise<void> => {
  await waitFor(() => {
    expect(pinnedIds()).toContain(sessionId);
    expect(rowIds()[0]).toBe(sessionId);
    within(sidebar()).getByRole('group', { name: 'Pinned' });
  }, WAIT);
};

const pinThroughTheStore = async ({ sessionId }: { readonly sessionId: string }): Promise<void> => {
  await useAppStore.getState().pinSession(sessionId as SessionId);
  await waitFor(() => expect(rowIds()[0]).toBe(sessionId), WAIT);
};

export const PIN_ROWS: ReadonlyArray<Row> = [
  {
    name: 'pins: Pin session from the card menu moves the session to Pinned at the top of the sidebar',
    covers: ['row menu: Pin session'],
    open: async (ctx) => {
      const target = otherSessionId(ctx.sessionId);
      expect(pinnedIds()).not.toContain(target);
      await chooseFromRowMenu({ sessionId: target, label: 'Pin session' });
      targetId = target;
    },
    lands: async () => {
      await expectPinnedOnTop({ sessionId: targetId });
      expect(rowIds().filter((id) => id === targetId)).toHaveLength(1);
      await onBoard();
      fireEvent.contextMenu(cardOf(targetId));
      expect(await screen.findByRole('menuitem', { name: 'Unpin session' }, WAIT)).toBeDefined();
      expect(screen.queryByRole('menuitem', { name: 'Pin session' })).toBeNull();
    },
  },
  {
    name: 'palette verb: Pin session pins the open session',
    covers: ['palette:Pin session'],
    open: async () => openPalette(/^Pin session$/, 'pin session'),
    lands: async (ctx) => expectPinnedOnTop({ sessionId: ctx.sessionId }),
  },
  {
    name: 'palette verb: Unpin session moves the session back into the open list',
    covers: ['palette:Unpin session'],
    open: async (ctx) => {
      await settle();
      orderBefore = rowIds();
      await pinThroughTheStore({ sessionId: ctx.sessionId });
      within(sidebar()).getByRole('group', { name: 'Pinned' });
      await openPalette(/^Unpin session$/, 'unpin session');
    },
    lands: async (ctx) => {
      await waitFor(() => expect(pinnedIds()).not.toContain(ctx.sessionId), WAIT);
      await waitFor(
        () => expect(within(sidebar()).queryByRole('group', { name: 'Pinned' })).toBeNull(),
        WAIT,
      );
      expect(rowIds()).toEqual(orderBefore);
    },
  },
  {
    name: 'pins: archiving a pinned session takes it off the sidebar and Undo brings it back under Pinned',
    covers: ['row menu: Archive', 'toast: Undo'],
    open: async (ctx) => {
      const target = otherSessionId(ctx.sessionId);
      await pinThroughTheStore({ sessionId: target });
      isMountlessArchive = true;
      await chooseFromRowMenu({ sessionId: target, label: /^Archive/ });
      await waitFor(() => expect(rowIds()).not.toContain(target), WAIT);
      expect(within(sidebar()).queryByRole('group', { name: 'Pinned' })).toBeNull();
      expect(pinnedIds()).toContain(target);
      fireEvent.click(await screen.findByRole('button', { name: 'Undo' }, WAIT));
      await settle();
      targetId = target;
    },
    lands: async () => {
      await expectPinnedOnTop({ sessionId: targetId });
      expect(rowIds().filter((id) => id === targetId)).toHaveLength(1);
    },
  },
  {
    name: 'opening a session beside puts it on the right of the one in front and gives it the focus',
    covers: ['openBesideOnStage'],
    open: async () => {
      await settle();
    },
    lands: async (ctx) => {
      const other = brandId<SessionId>({ value: otherSessionId(ctx.sessionId) });

      await openSessionBeside({ sessionId: other });

      await waitFor(
        () => expect(document.querySelectorAll('[data-pane-cell]')).toHaveLength(2),
        WAIT,
      );
      expect(useAppStore.getState().currentSessionId).toBe(other);
    },
  },
];
