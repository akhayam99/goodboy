// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { seedSessionMarks } from '../../../../app/components/MockScene/scenes/testing/sessionMarksSeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { PinnedSessions } from '.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  seedSessionMarks();
  stubStoryInvoke({ workflows_for_session: () => [], worktree_orphans: () => [] });
});

afterEach(cleanup);

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });

const mountSidebar = () => {
  const pins = useAppStore.getState().sessions.map((session, index) => ({
    id: brandId<SessionId>({ value: session.id }),
    at: index,
  }));
  useAppStore.setState({ sessionPins: { [WORKSPACE]: pins } });
  return render(
    <ToastProvider>
      <ObjectMenuProvider>
        <PinnedSessions workspaceId={WORKSPACE} isInSession={false} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
};

const rowsOf = (): ReadonlyArray<HTMLElement> =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-session-row][data-row]'));

const firstTwoRows = (): readonly [HTMLElement, HTMLElement] => {
  const [first, second] = rowsOf();
  if (first === undefined || second === undefined) {
    throw new Error('the sidebar shows fewer than two rows');
  }
  return [first, second];
};

describe('the sidebar session row menu', () => {
  it('opens the session menu on right click', () => {
    mountSidebar();
    const [first] = firstTwoRows();

    fireEvent.contextMenu(first);

    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Rename/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Archive/ })).toBeTruthy();
  });

  it('opens the session menu on Shift+F10 and on the menu key', () => {
    mountSidebar();
    const [first] = firstTwoRows();

    fireEvent.keyDown(first, { key: 'F10', shiftKey: true });
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.keyDown(first, { key: 'ContextMenu' });
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('shows no three dots on the row', () => {
    mountSidebar();

    for (const row of rowsOf()) {
      expect(row.querySelector('[aria-haspopup="menu"]')).toBeNull();
    }
  });

  it('archives from the menu, keeps the focus on the next row and Undo brings it back', async () => {
    mountSidebar();
    const [first, second] = firstTwoRows();
    const archivedId = first.getAttribute('data-row');
    const nextId = second.getAttribute('data-row');
    first.focus();

    fireEvent.contextMenu(first);
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: /Archive/ }));
    });

    await waitFor(() =>
      expect(useAppStore.getState().sessions.some((each) => each.id === archivedId)).toBe(false),
    );
    await waitFor(() => expect(document.activeElement?.getAttribute('data-row')).toBe(nextId));

    const undo = await screen.findByRole('button', { name: /Undo/ });
    await act(async () => {
      fireEvent.click(undo);
    });
    await waitFor(() =>
      expect(useAppStore.getState().sessions.some((each) => each.id === archivedId)).toBe(true),
    );
  });
});
