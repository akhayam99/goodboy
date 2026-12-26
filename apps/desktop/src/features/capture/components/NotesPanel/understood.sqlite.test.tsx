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
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace, listReminderEntries } from '@goodboy/db';
import { REMINDER_KINDS, type ReminderEntry, type WorkspaceId } from '@goodboy/types';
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
import { NotesPanel } from './index';

const NOW = new Date(2026, 11, 26, 16, 40).getTime();

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type TextParams = {
  readonly text: string;
};

type AtParams = {
  readonly day: number;
  readonly hour: number;
};

const at = ({ day, hour }: AtParams): number => new Date(2026, 11, day, hour).getTime();

const box = (): HTMLTextAreaElement =>
  screen.getByRole('textbox', { name: 'Write a note, or find one' });

const write = ({ text }: TextParams): void => {
  fireEvent.change(box(), { target: { value: text } });
};

const lit = (): ReadonlyArray<string | null> =>
  [...document.querySelectorAll('[data-note-mirror] mark')].map((mark) => mark.textContent);

const press = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const saved = async (): Promise<ReminderEntry | undefined> => {
  fireEvent.keyDown(box(), { key: 'Enter' });
  const rows = () =>
    listReminderEntries({ db: storySqlite(), workspaceId, kinds: REMINDER_KINDS, doneSince: 0 });
  await waitFor(async () => expect(await rows()).toHaveLength(1));
  return (await rows())[0];
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  localStorage.clear();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  const workspace = buildStoryWorkspace({ id: workspaceId });
  await insertWorkspace({ db, workspace });
  useAppStore.setState({ workspaces: [workspace], currentWorkspaceId: workspaceId });
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  render(<NotesPanel workspaceId={workspaceId} />);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('what the box understood', () => {
  it('lights the words, says the moment, and saves that moment without the words', async () => {
    write({ text: 'Call Robin about ledger-core tomorrow at 10:15' });

    expect(lit()).toEqual(['tomorrow', 'at 10:15']);
    expect(screen.getByRole('status').textContent).toBe('Reminds you tomorrow at 10:15');
    expect(await saved()).toMatchObject({
      kind: 'reminder',
      trigger: 'time',
      text: 'Call Robin about ledger-core',
      dueAt: new Date(2026, 11, 27, 10, 15).getTime(),
    });
  });

  it('lights the words in place when empty lines stand before them', () => {
    write({ text: '\n\ndomani alle 9 chiamare Robin\nsecond line tomorrow' });

    expect(lit()).toEqual(['domani', 'alle 9']);
    expect(document.querySelector('[data-note-mirror]')?.textContent).toBe(`${box().value}\u200b`);
  });

  it('offers the other hour with one press, and saves it', async () => {
    write({ text: 'call the bank at 5' });
    screen.getByRole('button', { name: 'Hour: 17:00' });
    press('05:00 instead');

    screen.getByRole('button', { name: 'Day: Tomorrow' });
    screen.getByText('That hour has passed today, so it is tomorrow.');
    expect(await saved()).toMatchObject({ dueAt: at({ day: 27, hour: 5 }), text: 'call the bank' });
  });

  it('changes the day with two presses and keeps the hour', async () => {
    write({ text: 'call the bank at 5' });
    press('Day: Today');
    const days = within(screen.getByRole('group', { name: 'Another day' }));
    expect(days.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Today',
      'Tomorrow',
      'Monday',
      'In a week',
      'Pick a day',
    ]);
    fireEvent.click(days.getByRole('button', { name: 'Monday' }));

    screen.getByRole('button', { name: 'Day: Monday' });
    expect((await saved())?.dueAt).toBe(at({ day: 28, hour: 17 }));
  });

  it('takes a day from the picker only when I press Set', async () => {
    write({ text: 'call the bank tomorrow' });
    press('Day: Tomorrow');
    press('Pick a day');
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '0002-12-30' } });
    expect(screen.getByRole('button', { name: 'Set' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '2026-12-30' } });
    press('Set');

    expect((await saved())?.dueAt).toBe(at({ day: 30, hour: 9 }));
  });

  it('moves Today to the next hour when the hour has passed', async () => {
    write({ text: 'standup tomorrow at 10:00' });
    press('Day: Tomorrow');
    press('Today');

    expect((await saved())?.dueAt).toBe(at({ day: 26, hour: 17 }));
  });

  it('saves every word after Not a date, and reads dates again in the next note', async () => {
    write({ text: 'tomorrow at 9 is the name of the song' });
    press('Not a date');
    expect(lit()).toEqual([]);
    expect(screen.queryByRole('status')).toBeNull();
    write({ text: 'tomorrow at 9 is the name of the song!' });
    expect(lit()).toEqual([]);

    expect(await saved()).toMatchObject({
      kind: 'todo',
      dueAt: null,
      text: 'tomorrow at 9 is the name of the song!',
    });
    write({ text: 'tomorrow' });
    expect(lit()).toEqual(['tomorrow']);
  });

  it('keeps what I pressed while I write on, until the box is empty', () => {
    write({ text: 'call at 5' });
    press('Hour: 17:00');
    press('18:00');
    write({ text: 'call Robin at 5' });
    screen.getByRole('button', { name: 'Hour: 18:00' });

    write({ text: '' });
    write({ text: 'call Robin at 5' });
    screen.getByRole('button', { name: 'Hour: 17:00' });
  });

  it('says once, at the first date, that it rings only while the app is open', () => {
    const line = 'Rings only while the app is open.';
    expect(screen.queryByText(line)).toBeNull();
    write({ text: 'tomorrow at 9 call Robin' });
    screen.getByText(line);
    write({ text: 'on Monday at 9 call Robin' });
    screen.getByText(line);

    cleanup();
    render(<NotesPanel workspaceId={workspaceId} />);
    write({ text: 'tomorrow at 9 call Mara' });
    expect(screen.queryByText(line)).toBeNull();
  });

  it('says what comes back, saves the rule, and remembers "once" when I take it off', async () => {
    write({ text: 'every Monday at 9:30 check the backups' });
    expect(lit()).toEqual(['every Monday', 'at 9:30']);
    screen.getByText('Every Monday');
    expect(screen.getByRole('status').textContent).toBe(
      'Reminds you on Monday at 09:30, then every Monday',
    );
    press('Day: Monday');
    press('Tomorrow');
    screen.getByText('Every Sunday');

    expect(await saved()).toMatchObject({
      text: 'check the backups',
      dueAt: new Date(2026, 11, 27, 9, 30).getTime(),
      repeatRule: 'week:0@570',
    });
    write({ text: 'every Monday call Robin' });
    press('Remind me once');
    expect(screen.queryByText('Every Monday')).toBeNull();
    write({ text: 'every Monday call Robin Hale' });
    expect(screen.queryByText('Every Monday')).toBeNull();
  });

  it('names the weekday of tomorrow in the small hours', () => {
    cleanup();
    vi.setSystemTime(new Date(2026, 11, 26, 0, 30));
    render(<NotesPanel workspaceId={workspaceId} />);
    write({ text: 'call Robin tomorrow' });

    screen.getByRole('button', { name: 'Day: Tomorrow, Sunday' });
  });

  it('keeps a word with @ or # that links to nothing', async () => {
    write({ text: 'ask @robin about #nowhere' });

    expect((await saved())?.text).toBe('ask @robin about #nowhere');
  });
});
