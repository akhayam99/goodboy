// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { DeleteSessionConfirm } from '../../features/session/components/DeleteSessionConfirm';
import { QuickActionsPopover } from '../../features/quick-actions/QuickActionsPopover';
import type { QuickActionItem } from '../../features/quick-actions/types';
import { ToastProvider } from '../../shared/components/Toast';

const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const session = aSession({ workspaceId: workspace.id, goal: 'Retry failed webhook deliveries' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [], scratch_dir_remove: null });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
  });
});

afterEach(cleanup);

const mountDelete = async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(
    <ToastProvider>
      <DeleteSessionConfirm
        session={session}
        onClose={onClose}
        trigger={({ arm }) => (
          <button type="button" onClick={arm}>
            Delete session
          </button>
        )}
      />
    </ToastProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Delete session' }));
  return {
    user,
    onClose,
    dialog: screen.getByRole('dialog', { name: 'Delete Retry failed webhook deliveries?' }),
  };
};

describe('keyboard, DeleteSessionConfirm', () => {
  it('lands on Cancel, never on the destructive button', async () => {
    const { dialog } = await mountDelete();
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));
  });

  it('Enter on the focused delete button never drops focus to the page body', async () => {
    const { user, dialog } = await mountDelete();
    const deleteBtn = within(dialog).getByRole('button', { name: 'Delete session' });
    deleteBtn.focus();
    await user.keyboard('{Enter}');
    expect(document.activeElement).not.toBe(document.body);
  });

  it('removes the session from the store on Delete session, and closes', async () => {
    const { user, onClose, dialog } = await mountDelete();
    await user.click(within(dialog).getByRole('button', { name: 'Delete session' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(useAppStore.getState().sessions.some((entry) => entry.id === session.id)).toBe(false);
  });

  it('keeps the session when Cancel is pressed', async () => {
    const { user, onClose, dialog } = await mountDelete();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().sessions.map((entry) => entry.id)).toEqual([session.id]);
  });

  it('Tab cycles through the popover controls and stays inside it', async () => {
    const { user, dialog } = await mountDelete();
    const seen = new Set<Element | null>();
    for (let step = 0; step < 6; step += 1) {
      await user.tab();
      seen.add(document.activeElement);
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    expect(seen.size).toBe(3);
  });
});

describe('keyboard, QuickActionsPopover arrow / tab navigation', () => {
  const items: ReadonlyArray<QuickActionItem> = [
    { id: 'review', label: 'review', sublabel: 'code review', group: 'workflow', perform: vi.fn() },
    { id: 'test', label: 'test', sublabel: 'run tests', group: 'workflow', perform: vi.fn() },
    {
      id: 'deploy',
      label: 'deploy',
      sublabel: 'deploy to env',
      group: 'workflow',
      perform: vi.fn(),
    },
  ];

  it('ArrowDown advances active index and calls onSelect with Enter', () => {
    const onSelect = vi.fn();
    render(
      <QuickActionsPopover items={items} emptyHint="" onSelect={onSelect} onDismiss={vi.fn()} />,
    );
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(items[1]);
  });

  it('ArrowUp wraps active index back (stays at 0 from 0)', () => {
    const onSelect = vi.fn();
    render(
      <QuickActionsPopover items={items} emptyHint="" onSelect={onSelect} onDismiss={vi.fn()} />,
    );
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(items[0]);
  });

  it('Tab key selects the active item', () => {
    const onSelect = vi.fn();
    render(
      <QuickActionsPopover items={items} emptyHint="" onSelect={onSelect} onDismiss={vi.fn()} />,
    );
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(onSelect).toHaveBeenCalledWith(items[0]);
  });

  it('Escape calls onDismiss', () => {
    const onDismiss = vi.fn();
    render(
      <QuickActionsPopover items={items} emptyHint="" onSelect={vi.fn()} onDismiss={onDismiss} />,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('renders empty hint when there are no items', () => {
    render(
      <QuickActionsPopover
        items={[]}
        emptyHint="nothing here"
        onSelect={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    screen.getByText(/nothing here/i);
  });
});
