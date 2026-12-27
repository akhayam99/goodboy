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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertReminderEntry, insertWorkspace, listReminderEntries } from '@goodboy/db';
import { REMINDER_KINDS, type WorkspaceId } from '@goodboy/types';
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
import { PenButton } from '../../../../app/components/AppTopBar/PenButton';
import { noteEntryOf } from '../../testing/noteEntryOf';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const BOX = 'Write a note, or find one';
const LONG = `Settlement rounding\n${'HB-1200, '.repeat(540)}\nlast line of the note`;

type TextParams = {
  readonly text: string;
};

type KeyParams = {
  readonly key: string;
};

type SeedParams = {
  readonly entries: ReadonlyArray<Parameters<typeof noteEntryOf>[0]>;
};

const rows = () =>
  listReminderEntries({
    db: storySqlite(),
    workspaceId,
    kinds: REMINDER_KINDS,
    doneSince: 0,
  });

const seed = async ({ entries }: SeedParams): Promise<void> => {
  for (const entry of entries) {
    await insertReminderEntry({
      db: storySqlite(),
      entry: noteEntryOf({ workspaceId, ...entry, id: `${entry.id}-${workspaceId}` }),
    });
  }
};

const boxOf = (): Promise<HTMLTextAreaElement> => screen.findByRole('textbox', { name: BOX });

const open = async (): Promise<HTMLTextAreaElement> => {
  if (screen.queryByRole('button', { name: /^Notes/ }) === null) {
    render(<PenButton />);
  }
  fireEvent.click(screen.getByRole('button', { name: /^Notes/ }));
  const box = await boxOf();
  await waitFor(() => expect(document.activeElement).toBe(box));
  return box;
};

const write = async ({ text }: TextParams): Promise<HTMLTextAreaElement> => {
  const box = await boxOf();
  fireEvent.change(box, { target: { value: text } });
  return box;
};

const press = ({ key }: KeyParams): void => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
};

const section = (name: string): Promise<HTMLElement> => screen.findByRole('region', { name });

const titlesIn = ({ element }: { readonly element: HTMLElement }): ReadonlyArray<string | null> =>
  [...element.querySelectorAll('[data-note-title]')].map((title) => title.textContent);

beforeAll(async () => {
  useAppStore = await importStore();
  await import('./index');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  localStorage.clear();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  const workspace = buildStoryWorkspace({ id: workspaceId });
  await insertWorkspace({ db, workspace });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: workspaceId });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('writing a note', () => {
  it('goes from the pen to saved with typing and Enter, and closes', async () => {
    const box = await open();
    await write({ text: 'Ask Robin about ledger-core' });
    fireEvent.keyDown(box, { key: 'Enter' });

    await waitFor(() => expect(useAppStore.getState().notesPanel.isOpen).toBe(false));
    expect(await rows()).toMatchObject([
      { kind: 'todo', text: 'Ask Robin about ledger-core', trigger: 'none' },
    ]);
    expect((await open()).value).toBe('');
  });

  it('saves one note when Enter is held or pressed twice', async () => {
    const box = await open();
    await write({ text: 'Once' });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Enter', repeat: true });

    await waitFor(() => expect(useAppStore.getState().notesPanel.isOpen).toBe(false));
    expect(await rows()).toHaveLength(1);
  });

  it('keeps a line on Shift Enter and saves a paste of 5,000 characters whole', async () => {
    const box = await open();
    await write({ text: LONG });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(await rows()).toHaveLength(0);
    fireEvent.keyDown(box, { key: 'Enter' });

    await waitFor(async () => expect(await rows()).toHaveLength(1));
    const [saved] = await rows();
    expect(`${saved?.text}\n${saved?.body}`).toBe(LONG);
  });

  it('never saves while a letter is being composed', async () => {
    const box = await open();
    await write({ text: 'にほん' });
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true });

    expect(await rows()).toHaveLength(0);
    expect(useAppStore.getState().notesPanel.isOpen).toBe(true);
  });

  it('keeps the text after Escape and after a restart, until it is saved', async () => {
    await open();
    await write({ text: 'half a thought' });
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(useAppStore.getState().notesPanel.isOpen).toBe(false));

    useAppStore.setState({ noteDrafts: {} });
    await open();
    await waitFor(async () => expect((await boxOf()).value).toBe('half a thought'));
  });

  it('keeps the text and says why when the save fails', async () => {
    const box = await open();
    await write({ text: 'Keep me' });
    const db = storySqlite();
    const original = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation(async (sql, params) => {
      if (sql.includes('reminders')) {
        throw new Error('The disk is full.');
      }
      return original(sql, params);
    });
    fireEvent.keyDown(box, { key: 'Enter' });

    expect((await screen.findByRole('alert')).textContent).toBe(
      "Couldn't save the note. Your text is still here. The disk is full.",
    );
    expect(box.value).toBe('Keep me');
  });
});

describe('finding a note', () => {
  it('finds while I write, and Enter still saves a new note', async () => {
    await seed({ entries: [{ id: 'relay', text: 'Look at notify-relay' }] });
    const box = await open();
    await screen.findByText('Look at notify-relay');
    await write({ text: 'relay' });

    const found = await section('Already in your notes');
    expect(titlesIn({ element: found })).toEqual(['Look at notify-relay']);
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(async () =>
      expect((await rows()).map((entry) => entry.text)).toEqual(['Look at notify-relay', 'relay']),
    );
    expect(useAppStore.getState().notesPanel.entryId).toBeNull();
  });

  it('goes to the rows with the arrow, opens with Enter and comes back to the box', async () => {
    await seed({
      entries: [
        { id: 'one', text: 'relay one', createdAt: 2 },
        { id: 'two', text: 'relay two', createdAt: 1 },
      ],
    });
    const box = await open();
    await screen.findByText('relay one');
    await write({ text: 'relay' });
    box.setSelectionRange(5, 5);
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toContain('relay one');
    press({ key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toContain('relay two');
    press({ key: 'ArrowUp' });
    press({ key: 'ArrowUp' });
    expect(document.activeElement).toBe(box);
  });

  it('gives a letter pressed on a row back to the box', async () => {
    await seed({ entries: [{ id: 'one', text: 'relay one' }] });
    const box = await open();
    await screen.findByText('relay one');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    press({ key: 'x' });

    expect(document.activeElement).toBe(box);
  });
});

describe('the list', () => {
  const DAY = 86_400_000;

  it('shows three late ones, then all, and moves all of them to tomorrow with one Undo', async () => {
    await seed({
      entries: Array.from({ length: 10 }, (_, index) => ({
        id: `late-${index}`,
        kind: 'reminder' as const,
        trigger: 'time' as const,
        text: `Late ${index}`,
        dueAt: Date.now() - (index + 1) * DAY,
      })),
    });
    await open();
    const late = await section('Late');
    expect(titlesIn({ element: late })).toEqual(['Late 0', 'Late 1', 'Late 2']);
    fireEvent.click(within(late).getByRole('button', { name: 'Show 7 more late' }));
    expect(titlesIn({ element: late })).toHaveLength(10);

    fireEvent.click(within(late).getByRole('button', { name: 'All to tomorrow' }));
    await section('Later');
    expect(screen.queryByRole('region', { name: 'Late' })).toBeNull();
    expect(useAppStore.getState().undoStack).toHaveLength(1);
    await useAppStore.getState().undoLastOperation();
    expect(titlesIn({ element: await section('Late') })).toHaveLength(10);
    expect((await rows()).every((entry) => entry.snoozedUntil === null)).toBe(true);
  });

  it('ticks a note off, keeps it at the foot and opens it again', async () => {
    await seed({ entries: [{ id: 'one', text: 'Call Robin' }] });
    await open();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Done: Call Robin' }));
    const foot = await screen.findByRole('button', { name: '1 done' });
    expect(screen.queryByText('Call Robin')).toBeNull();

    fireEvent.click(foot);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Open again: Call Robin' }));
    await screen.findByRole('checkbox', { name: 'Done: Call Robin' });
    expect((await rows())[0]?.doneAt).toBeNull();
  });

  it('draws only what is in view of 200 notes', async () => {
    await seed({
      entries: Array.from({ length: 200 }, (_, index) => ({
        id: `n-${index}`,
        text: `N ${index}`,
      })),
    });
    await open();
    const notes = await section('Notes');
    expect(titlesIn({ element: notes })).toHaveLength(12);
    fireEvent.click(within(notes).getByRole('button', { name: 'Show 188 more notes' }));

    expect(titlesIn({ element: notes }).length).toBeLessThan(80);
  });

  it('keeps the notes of another workspace out, and shows its late ones with its name', async () => {
    const other = nextWorkspaceId();
    await insertWorkspace({
      db: storySqlite(),
      workspace: buildStoryWorkspace({ id: other, slug: 'northwind', name: 'Northwind' }),
    });
    await seed({ entries: [{ id: 'mine', text: 'Mine' }] });
    useAppStore.setState((state) => ({
      workspaces: [
        ...state.workspaces,
        buildStoryWorkspace({ id: other, slug: 'northwind', name: 'Northwind' }),
      ],
    }));
    const dueAt = Date.now() - 1000;
    await seed({
      entries: [
        { id: 'other', text: 'Not mine', workspaceId: other },
        { id: 'ahead', text: 'Ahead', workspaceId: other, dueAt: Date.now() + 172_800_000 },
        ...[1, 2, 3, 4].map((day) => ({
          id: `late-${day}`,
          text: `Late ${day}`,
          workspaceId: other,
          dueAt: dueAt - day,
        })),
      ],
    });
    await useAppStore.getState().loadCaptureEntries({ workspaceId: other, doneSince: 0 });
    await open();
    await screen.findByText('Mine');

    const late = await section('Late in other workspaces');
    expect(titlesIn({ element: late })).toHaveLength(3);
    expect(within(late).getAllByText('Northwind')).toHaveLength(3);
    fireEvent.click(
      within(late).getByRole('button', { name: 'Show 1 more late in other workspaces' }),
    );
    fireEvent.click(within(late).getByRole('checkbox', { name: 'Done: Late 1' }));
    await waitFor(() => expect(titlesIn({ element: late })).not.toContain('Late 1'));
    expect(titlesIn({ element: late })).toHaveLength(3);

    expect(screen.queryByText('Not mine')).toBeNull();
    expect(screen.queryByText('Ahead')).toBeNull();
    await write({ text: 'mine' });
    expect(titlesIn({ element: await section('Already in your notes') })).toHaveLength(2);
  });
});

describe('the dot on the pen', () => {
  const MINUTE = 60_000;
  const dot = (): Element | null => document.querySelector('[data-late-notes]');
  const pen = (): HTMLElement => screen.getByRole('button', { name: /^Notes/ });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows while something is late in any workspace, and says how many', async () => {
    const other = nextWorkspaceId();
    await insertWorkspace({
      db: storySqlite(),
      workspace: buildStoryWorkspace({ id: other, slug: 'northwind', name: 'Northwind' }),
    });
    const now = new Date(2026, 11, 26, 16, 40).getTime();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now });
    await seed({
      entries: [
        { id: 'here', dueAt: now - MINUTE },
        { id: 'there', dueAt: now - MINUTE, workspaceId: other },
        { id: 'tonight', dueAt: now + 60 * MINUTE },
        { id: 'plain' },
      ],
    });
    const { loadCaptureEntries, markCaptureDone, snoozeCapture } = useAppStore.getState();
    render(<PenButton />);
    expect(dot()).toBeNull();
    expect(pen().getAttribute('aria-label')).not.toContain('late');

    await act(async () => {
      await loadCaptureEntries({ workspaceId, doneSince: 0 });
      await loadCaptureEntries({ workspaceId: other, doneSince: 0 });
    });
    expect(dot()).not.toBeNull();
    expect(pen().getAttribute('aria-label')).toContain(', 2 reminders are late');

    const [here, there] = ['here', 'there'].map((id) =>
      useAppStore.getState().captureEntries.find((entry) => entry.id.startsWith(`${id}-`)),
    );
    if (here === undefined || there === undefined) {
      throw new Error('the notes were not loaded');
    }
    await act(async () => {
      await markCaptureDone({ workspaceId: other, entryId: there.id });
    });
    expect(pen().getAttribute('aria-label')).toContain(', 1 reminder is late');

    await act(async () => {
      await snoozeCapture({ workspaceId, entryId: here.id, snoozedUntil: now + 10 * MINUTE });
    });
    expect(dot()).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9 * MINUTE);
    });
    expect(dot()).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2 * MINUTE);
    });
    expect(dot()).not.toBeNull();
    expect(pen().getAttribute('aria-label')).toContain(', 1 reminder is late');
  });
});

describe('an open note', () => {
  const openRow = async (name: string): Promise<HTMLTextAreaElement> => {
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));
    return screen.findByRole('textbox', { name: 'Note' });
  };

  it('shows the whole text, saves as I type and goes back to the list', async () => {
    await seed({ entries: [{ id: 'long', text: 'Settlement', body: 'line\n\nlast' }] });
    await open();
    const field = await openRow('Settlement');
    expect(field.value).toBe('Settlement\nline\n\nlast');

    fireEvent.change(field, { target: { value: 'Settlement\nline\n\nlast one\n' } });
    await waitFor(async () => expect((await rows())[0]?.body).toBe('line\n\nlast one'));
    expect(field.value).toBe('Settlement\nline\n\nlast one\n');
    fireEvent.click(screen.getByRole('button', { name: 'Back to notes' }));
    await boxOf();
  });

  it('goes back to the list with Escape before it closes', async () => {
    await seed({ entries: [{ id: 'one', text: 'One' }] });
    await open();
    await openRow('One');
    fireEvent.keyDown(window, { key: 'Escape' });
    await boxOf();

    expect(useAppStore.getState().notesPanel.isOpen).toBe(true);
  });

  it('gives a note a reminder, takes it away, and undoes both', async () => {
    await seed({ entries: [{ id: 'one', text: 'One', kind: 'note' }] });
    await open();
    await openRow('One');
    fireEvent.click(screen.getByRole('button', { name: 'Remind me' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Tomorrow' }));
    await screen.findByText(/^Tomorrow 09:00$/);
    expect((await rows())[0]).toMatchObject({ kind: 'reminder', trigger: 'time' });

    fireEvent.click(screen.getByRole('button', { name: 'Clear reminder' }));
    await waitFor(async () => expect((await rows())[0]?.dueAt).toBeNull());
    await useAppStore.getState().undoLastOperation();
    expect((await rows())[0]?.kind).toBe('reminder');
    await useAppStore.getState().undoLastOperation();
    expect((await rows())[0]).toMatchObject({ kind: 'note', trigger: 'none', dueAt: null });
  });

  it('ends one time of a note that repeats, skips the next, and stops it', async () => {
    const monday = new Date(2026, 11, 21, 9).getTime();
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 26, 16, 40) });
    await seed({
      entries: [
        { id: 'one', text: 'Backups', dueAt: monday, trigger: 'time', repeatRule: 'week:1@540' },
      ],
    });
    await open();
    await openRow('Backups');
    fireEvent.click(screen.getByRole('button', { name: 'Done for this time' }));
    fireEvent.click(
      await screen.findByRole('button', { name: /^Backups, Every Monday, Monday 09:00/ }),
    );

    const skip = await screen.findByRole('button', { name: 'Skip this time' });
    expect(skip.dataset['variant']).toBe('secondary');
    fireEvent.click(screen.getByRole('button', { name: 'Stop repeating' }));
    await screen.findByRole('button', { name: 'Done' });
    expect((await rows())[0]).toMatchObject({
      dueAt: new Date(2026, 11, 28, 9).getTime(),
      repeatRule: null,
      doneAt: null,
    });
    vi.useRealTimers();
  });

  it('starts a session with the whole note as its goal', async () => {
    await seed({ entries: [{ id: 'one', text: 'Goal', body: 'with every line' }] });
    await open();
    await openRow('Goal');
    fireEvent.click(screen.getByRole('button', { name: 'Start a session' }));

    await waitFor(() => expect(useAppStore.getState().notesPanel.isOpen).toBe(false));
    expect(useAppStore.getState().sessionDrafts[workspaceId]?.workflowGoal).toBe(
      'Goal\nwith every line',
    );
  });

  it('deletes in the danger colour, with Undo', async () => {
    await seed({ entries: [{ id: 'one', text: 'One' }] });
    await open();
    await openRow('One');
    const remove = screen.getByRole('button', { name: 'Delete' });
    expect(remove.dataset['intent']).toBe('destructive');
    fireEvent.click(remove);

    await waitFor(async () => expect(await rows()).toHaveLength(0));
    await boxOf();
    await useAppStore.getState().undoLastOperation();
    expect(await rows()).toHaveLength(1);
  });

  it('shows what another window wrote, at once when I typed nothing', async () => {
    await seed({ entries: [{ id: 'one', text: 'One' }] });
    await open();
    const field = await openRow('One');
    const [entry] = useAppStore.getState().captureEntries;
    useAppStore.setState({
      captureEntries: entry === undefined ? [] : [{ ...entry, text: 'Two' }],
    });

    await waitFor(() => expect(field.value).toBe('Two'));
  });
});
