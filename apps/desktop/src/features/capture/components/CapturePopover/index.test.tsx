// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { CapturePopover } from './index';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const PLACEHOLDER = 'Jot a todo, a note or a reminder';

const type = ({ text }: { readonly text: string }): HTMLInputElement => {
  const input = screen.getByLabelText(PLACEHOLDER);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('the capture field is not an input');
  }
  fireEvent.change(input, { target: { value: text } });
  return input;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the capture popover', () => {
  it('shows what will be saved: the kind, the time, the struck words and the firing note', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'Ping Teo tomorrow at 9' });

    const preview = document.querySelector('[data-capture-preview]');
    expect(preview?.textContent).toContain('Reminder');
    expect(preview?.textContent).toContain('Fires only while the app is open.');
    expect(preview?.textContent).toContain('Ping Teo');
    expect(preview?.querySelector('.line-through')?.textContent).toContain('tomorrow');
  });

  it('reads Italian words the same way', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'domani alle 9 rivedere payments-api' });

    expect(document.querySelector('[data-capture-preview]')?.textContent).toContain('Reminder');
  });

  it('saves a todo on Enter, clears the field and offers Undo', async () => {
    const onSaved = vi.fn();
    render(<CapturePopover workspaceId={workspaceId} onSaved={onSaved} onOpenList={vi.fn()} />);

    const input = type({ text: 'Merge ledger-core' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(useAppStore.getState().captureEntries.map((line) => [line.kind, line.text])).toEqual([
      ['todo', 'Merge ledger-core'],
    ]);
    expect(input.value).toBe('');
    expect(useAppStore.getState().undoStack).toHaveLength(1);
  });

  it('changes the kind with Tab', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    const input = type({ text: 'Merge ledger-core' });
    fireEvent.keyDown(input, { key: 'Tab' });

    expect(document.querySelector('[data-capture-preview]')?.textContent).toContain('Reminder');
  });

  it('keeps the text and says so when the insert fails', async () => {
    const db = storySqlite();
    const original = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (sql.includes('INTO reminders')) {
        throw new Error('disk unavailable');
      }
      return original(sql, params);
    });
    const onSaved = vi.fn();
    render(<CapturePopover workspaceId={workspaceId} onSaved={onSaved} onOpenList={vi.fn()} />);

    const input = type({ text: 'Merge ledger-core' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('disk unavailable'),
    );
    expect(input.value).toBe('Merge ledger-core');
    expect(onSaved).not.toHaveBeenCalled();
    expect(useAppStore.getState().captureEntries).toEqual([]);
  });

  it('lists the five most recent lines and opens Your list', async () => {
    const onOpenList = vi.fn();
    for (let index = 1; index <= 6; index += 1) {
      await useAppStore.getState().addCaptureEntry({
        workspaceId,
        kind: 'todo',
        text: `Line ${index}`,
        trigger: 'none',
        dueAt: null,
        target: null,
        meeting: null,
        repoPath: null,
        isUndoable: false,
      });
    }
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={onOpenList} />);

    expect(document.querySelectorAll('[data-capture-recent]')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Open your list' }));

    expect(onOpenList).toHaveBeenCalledTimes(1);
  });
});
