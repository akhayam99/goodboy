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
import { insertWorkspace } from '@goodboy/db';
import type { ReminderKind, WorkspaceId } from '@goodboy/types';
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
import { ReminderNeedsYouCards } from '../../../calendar/reminders/ReminderNeedsYouCards';
import { requestRename } from '../../../../shared/utils/renameRequest';
import { captureLineObjectKey } from '../../../actions/kinds/captureLineObjectKey';
import { CapturePopover } from '../CapturePopover';
import { YourListDrawerList } from '../../YourListDrawerList';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const HOUR_MS = 3_600_000;
const LONG = `Harborline rollout: ${'check the settlement export with nadia-p, '.repeat(50)}`
  .slice(0, 1999)
  .concat('.');
const WORD = 'x'.repeat(400);
const LINES = 'First ask omar-t\nthen dana-r\n\n  and send it';

type LineParams = {
  readonly text: string;
  readonly kind?: ReminderKind;
  readonly dueAt?: number | null;
};

const addLine = async ({ text, kind = 'note', dueAt = null }: LineParams) => {
  const result = await useAppStore.getState().addCaptureEntry({
    workspaceId,
    kind,
    text,
    trigger: dueAt === null ? 'none' : 'time',
    dueAt,
    target: null,
    meeting: null,
    repoPath: null,
    isUndoable: false,
  });
  if (!result.isOk) {
    throw new Error('the line was not stored');
  }
  return result.value;
};

const stored = async () => {
  const [row] = await storySqlite().select<{
    readonly text: string;
    readonly due_at: number | null;
    readonly snoozed_until: number | null;
  }>('SELECT text, due_at, snoozed_until FROM reminders', []);
  return row;
};

const opened = (): HTMLElement => screen.getByRole('group', { name: 'The whole line' });

const lineNow = (): HTMLElement => {
  const button = document.querySelector<HTMLElement>('[data-capture-line-text]');
  if (button === null) {
    throw new Error('no closed line');
  }
  return button;
};

const line = (): Promise<HTMLElement> => waitFor(() => lineNow());

const press = ({ name }: { readonly name: string }): void => {
  fireEvent.click(within(opened()).getByRole('button', { name }));
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
});

afterEach(cleanup);

describe('a line opened in place', () => {
  it.each([
    ['2,000 characters', LONG],
    ['one long word', WORD],
    ['several lines', LINES],
  ])('shows all of %s in the list, to read and select', async (_name, text) => {
    await addLine({ text });
    render(<YourListDrawerList />);

    fireEvent.click(await line());

    const whole = opened().querySelector('p');
    expect(whole?.textContent).toBe(text);
  });

  it('closes on Escape and on Close, and gives the focus back to the line', async () => {
    await addLine({ text: LONG });
    render(<YourListDrawerList />);
    fireEvent.click(await line());
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'The whole line' })).toBeNull();
    expect(document.activeElement).toBe(lineNow());

    fireEvent.click(lineNow());
    press({ name: 'Close' });
    expect(screen.queryByRole('group', { name: 'The whole line' })).toBeNull();
  });

  it('opens from Recent in the box of the pen, and edits there', async () => {
    await addLine({ text: LONG });
    render(<CapturePopover workspaceId={workspaceId} onSaved={vi.fn()} onOpenList={vi.fn()} />);
    fireEvent.click(lineNow());
    expect(opened().querySelector('p')?.textContent).toBe(LONG);

    press({ name: 'Edit' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Text of the line' }), {
      target: { value: LINES },
    });
    press({ name: 'Save' });
    await waitFor(async () => expect((await stored())?.text).toBe(LINES));
    await waitFor(() => expect(opened().querySelector('p')?.textContent).toBe(LINES));
  });

  it('opens the form at once from Edit in the menu, a second time too', async () => {
    const entry = await addLine({ text: LINES });
    render(<YourListDrawerList />);
    await line();
    const request = () =>
      requestRename({
        objectKey: captureLineObjectKey({ entryId: entry.id }),
        anchorKey: entry.id,
      });
    for (const _turn of [1, 2]) {
      fireEvent(window, new Event('focus'));
      request();
      await screen.findByRole('textbox', { name: 'Text of the line' });
      press({ name: 'Cancel' });
      expect(screen.queryByRole('textbox', { name: 'Text of the line' })).toBeNull();
    }
    expect((await stored())?.text).toBe(LINES);
  });

  it('opens a due reminder on its card on the Board, without leaving the page', async () => {
    const reminder = await addLine({ text: LONG, kind: 'reminder', dueAt: Date.now() - HOUR_MS });
    const navigate = vi.spyOn(useAppStore.getState(), 'navigate');
    render(<ReminderNeedsYouCards reminders={[reminder]} />);
    fireEvent.click(screen.getByRole('button', { name: /^Open Harborline rollout/ }));
    expect(opened().querySelector('p')?.textContent).toBe(LONG);
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('the date of a reminder', () => {
  const openForm = async ({ dueAt }: { readonly dueAt: number }) => {
    await addLine({ text: 'Call kenji-w', kind: 'reminder', dueAt });
    render(<YourListDrawerList />);
    fireEvent.click(await line());
    press({ name: 'Edit' });
    return screen.getByPlaceholderText('Move it to, such as 4 February at 9:30');
  };

  it('shows the date before it saves, moves it earlier too, and one Undo brings it back', async () => {
    const dueAt = Date.now() + 400 * 24 * HOUR_MS;
    const field = await openForm({ dueAt });
    fireEvent.change(field, { target: { value: '4 February at 9:30' } });

    const shown = opened().querySelector('[data-capture-line-date]')?.textContent ?? '';
    expect(shown.startsWith('Moves to ')).toBe(true);
    expect(shown).toContain('February 4');
    expect(shown.endsWith('09:30')).toBe(true);
    expect((await stored())?.due_at).toBe(dueAt);

    press({ name: 'Save' });
    await waitFor(async () => expect((await stored())?.due_at).not.toBe(dueAt));
    const moved = new Date((await stored())?.due_at ?? 0);
    expect([moved.getMonth(), moved.getDate(), moved.getHours(), moved.getMinutes()]).toEqual([
      1, 4, 9, 30,
    ]);
    expect(useAppStore.getState().captureEntries[0]?.dueAt).toBe(moved.getTime());

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect((await stored())?.due_at).toBe(dueAt);
    expect(useAppStore.getState().captureEntries[0]?.dueAt).toBe(dueAt);
  });

  it('takes the place of a snooze', async () => {
    const entry = await addLine({
      text: 'Call kenji-w',
      kind: 'reminder',
      dueAt: Date.now() - HOUR_MS,
    });
    await useAppStore.getState().snoozeCapture({
      workspaceId,
      entryId: entry.id,
      snoozedUntil: Date.now() + 90 * 24 * HOUR_MS,
    });
    render(<YourListDrawerList />);
    fireEvent.click(await line());
    press({ name: 'Edit' });
    const field = screen.getByPlaceholderText('Move it to, such as 4 February at 9:30');
    fireEvent.change(field, { target: { value: 'tomorrow at 8:15' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(async () => expect((await stored())?.snoozed_until).toBeNull());
  });

  it('says that the words hold no date, and saves nothing', async () => {
    const field = await openForm({ dueAt: Date.now() + HOUR_MS });
    fireEvent.change(field, { target: { value: 'some day' } });
    within(opened()).getByText(/No date in these words/);
    expect(within(opened()).getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('offers no date on a note', async () => {
    await addLine({ text: LINES });
    render(<YourListDrawerList />);
    fireEvent.click(await line());
    press({ name: 'Edit' });
    expect(within(opened()).getAllByRole('textbox')).toHaveLength(1);
  });
});
