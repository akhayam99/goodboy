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
import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type WorkspaceId,
} from '@goodboy/types';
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
import { useCallQuietStore } from '../../../notifications/away/callQuietStore';
import { CapturePopover } from './index';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const PLACEHOLDER = 'Jot a todo, a note or a reminder';
const HOUR_MS = 3_600_000;

const type = ({ text }: { readonly text: string }): HTMLInputElement => {
  const input = screen.getByLabelText(PLACEHOLDER);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('the capture field is not an input');
  }
  fireEvent.change(input, { target: { value: text } });
  return input;
};

const kindText = (): string | null => screen.getByTestId('capture-kind').textContent;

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
  useCallQuietStore.setState({ quiet: null });
  vi.restoreAllMocks();
});

describe('the capture popover', () => {
  it('shows no examples and no preview while the field is empty', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    expect(document.querySelector('[data-capture-preview]')).toBeNull();
    expect(screen.queryByText('Saves')).toBeNull();
    expect(screen.queryByText('note: ask Teo about ledger-core')).toBeNull();
    expect(kindText()).toContain('Todo');
  });

  it('shows what will be saved: the time, the struck words and the firing note', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'Ping Teo tomorrow at 9' });

    const preview = document.querySelector('[data-capture-preview]');
    expect(kindText()).toContain('Reminder');
    expect(preview?.textContent).toContain('Tomorrow 09:00');
    expect(preview?.textContent).toContain('Fires only while the app is open.');
    expect(preview?.textContent).toContain('Saves');
    expect(preview?.textContent).toContain('Ping Teo');
    expect(preview?.querySelector('.line-through')?.textContent).toContain('tomorrow');
  });

  it('leaves the Saves line out when the stored text is the typed text', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'Merge ledger-core' });

    expect(document.querySelector('[data-capture-preview]')).toBeNull();
    expect(screen.queryByText('Saves')).toBeNull();
  });

  it('reads Italian words the same way', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'domani alle 9 rivedere payments-api' });

    expect(kindText()).toContain('Reminder');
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

  it('says what was saved in the toast, with the time of a reminder', async () => {
    const onSaved = vi.fn();
    render(<CapturePopover workspaceId={workspaceId} onSaved={onSaved} onOpenList={vi.fn()} />);

    const input = type({ text: 'Ping Teo tomorrow at 9' });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const toast = useAppStore.getState().undoNotices[0]?.toast;
    expect(toast?.title).toBe('Saved as a reminder for Tomorrow 09:00');
    expect(toast?.message).toBe('Ping Teo');
  });

  it('changes the kind with Tab', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    const input = type({ text: 'Merge ledger-core' });
    fireEvent.keyDown(input, { key: 'Tab' });

    expect(kindText()).toContain('Reminder');
  });

  it('changes the kind with a click on the kind', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'Merge ledger-core' });
    fireEvent.click(screen.getByTestId('capture-kind'));
    expect(kindText()).toContain('Reminder');
    fireEvent.click(screen.getByTestId('capture-kind'));
    expect(kindText()).toContain('Note');
  });

  it('shows the call as a chip that the cross turns off', () => {
    const start = Date.now();
    const event = {
      id: 'src-northwind:standup:1',
      sourceId: brandId<CalendarSourceId>({ value: 'src-northwind' }),
      calendarId: 'team',
      uid: 'standup',
      title: 'Harborline standup',
      start,
      end: start + HOUR_MS,
      isAllDay: false,
      location: null,
      callLink: null,
      isCallLinkTrusted: false,
      attendees: [],
      status: 'confirmed',
      isBusyOnly: false,
    } satisfies CalendarEvent;
    useAppStore.setState({
      calendarDay: {
        range: { from: start, to: start + 24 * HOUR_MS },
        events: [event],
        cancelled: [],
        hiddenCount: 0,
        failedSources: [],
      },
    });
    useCallQuietStore.setState({ quiet: { eventId: event.id, until: start + HOUR_MS } });
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    type({ text: 'Send the notes to Harborline' });
    expect(document.querySelector('[data-capture-preview]')?.textContent).toContain(
      'Harborline standup',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Do not link to Harborline standup' }));

    expect(document.querySelector('[data-capture-preview]')).toBeNull();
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

  it('shows a row for every trigger with what it waits for, and hides Recent once you type', async () => {
    const waiting = [
      { text: 'Wait for CI', trigger: 'ci_green', target: { kind: 'pull_request', id: 's1//412' } },
      { text: 'Ask the agent', trigger: 'agent_done', target: { kind: 'session', id: 's1' } },
      { text: 'Thank Mara', trigger: 'call_end', target: { kind: 'event', id: 'standup' } },
    ] as const;
    for (const line of waiting) {
      await useAppStore.getState().addCaptureEntry({
        workspaceId,
        kind: 'reminder',
        text: line.text,
        trigger: line.trigger,
        dueAt: null,
        target: line.target,
        meeting: null,
        repoPath: null,
        isUndoable: false,
      });
    }
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    const rows = Array.from(document.querySelectorAll('[data-capture-recent]')).map(
      (row) => row.textContent ?? '',
    );
    expect(rows).toHaveLength(3);
    expect(rows.join('|')).toContain('When CI is green');
    expect(rows.join('|')).toContain('When the agent is done');
    expect(rows.join('|')).toContain('When the call ends');

    type({ text: 'Merge ledger-core' });
    expect(document.querySelectorAll('[data-capture-recent]')).toHaveLength(0);
  });

  it('keeps the door to Your list and no Recent title when the workspace has no line', () => {
    const onOpenList = vi.fn();
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={onOpenList} />);

    expect(screen.queryByRole('heading', { name: 'Recent' })).toBeNull();
    expect(document.querySelectorAll('[data-capture-recent]')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Open your list' }));

    expect(onOpenList).toHaveBeenCalledTimes(1);
  });

  it('lists the keys in one footer', () => {
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);

    const footer = document.querySelector('[data-slot="key-footer"]');
    expect(footer?.textContent).toContain('Save');
    expect(footer?.textContent).toContain('Change kind');
    expect(footer?.textContent).toContain('Close');
  });
});
