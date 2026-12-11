// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type CalendarEvent,
  type CalendarSource,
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
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { ToastProvider } from '../../../shared/components/Toast';
import { UndoToastBridge } from '../../../app/components/UndoToastBridge';
import { DrawerHost } from '../../../app/components/DrawerHost';
import { CalendarPage } from './CalendarPage';

const MAC: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-this-mac' }),
  kind: 'eventkit',
  label: 'This Mac',
  host: null,
  createdAt: 10,
};

const NOW = new Date(2026, 11, 7, 14, 20, 0).getTime();
const HOUR_MS = 3_600_000;

const KICKOFF: CalendarEvent = {
  id: 'src-this-mac:kickoff:1',
  sourceId: MAC.id,
  calendarId: 'northwind',
  uid: 'kickoff@northwind',
  title: 'Northwind kickoff',
  start: NOW - 3 * HOUR_MS,
  end: NOW - 2 * HOUR_MS,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type LineParams = {
  readonly text: string;
  readonly dueAt: number | null;
};

const addLine = async ({ text, dueAt }: LineParams): Promise<void> => {
  await useAppStore.getState().addCaptureEntry({
    workspaceId,
    kind: 'reminder',
    text,
    trigger: dueAt === null ? 'none' : 'time',
    dueAt,
    target: null,
    meeting: null,
    repoPath: null,
    isUndoable: false,
  });
};

const showPage = () =>
  render(
    <ToastProvider>
      <UndoToastBridge />
      <CalendarPage workspaceId={workspaceId} />
      <DrawerHost slot="detail" />
    </ToastProvider>,
  );

const headCount = async (): Promise<string | null> => {
  const head = await screen.findByRole('button', { name: /^Your list/ });
  return head.querySelector('[data-notes-count]')?.textContent ?? null;
};

const drawerCount = (): string | null => {
  const drawer = screen.getByRole('region', { name: 'Your list' });
  return drawer.querySelector('[data-notes-count]')?.textContent ?? null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  await useAppStore.getState().addCalendarSource({ source: MAC });
  stubStoryInvoke({ calendar_list_events: () => ({ items: [KICKOFF], failedSources: [] }) });
  useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  vi.useRealTimers();
});

describe('the Notes drawer', () => {
  it('opens from Notes on Your list with the same due count as the head, and closes again', async () => {
    await addLine({ text: 'Reply to Mara about the sandbox', dueAt: NOW - 60_000 });
    await addLine({ text: 'Check the payments-api flaky test', dueAt: NOW - 120_000 });
    await addLine({ text: 'Book the room for the Cascadia offsite', dueAt: NOW + 48 * HOUR_MS });
    showPage();

    fireEvent.click(await screen.findByRole('button', { name: /^Your list/ }));

    const drawer = await screen.findByRole('region', { name: 'Your list' });
    within(drawer).getByText('Reply to Mara about the sandbox');
    within(drawer).getByText('Book the room for the Cascadia offsite');
    expect(await headCount()).toBe('2');
    expect(drawerCount()).toBe('2');

    fireEvent.click(await screen.findByRole('button', { name: /^Your list/ }));

    expect(useAppStore.getState().drawer).toBeNull();
  });

  it('checks a line off in place, drops the count with the head, and brings it back with the keyboard undo', async () => {
    await addLine({ text: 'Reply to Mara about the sandbox', dueAt: NOW - 60_000 });
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Your list/ }));
    const drawer = await screen.findByRole('region', { name: 'Your list' });

    fireEvent.click(
      within(drawer).getByRole('checkbox', { name: 'Mark done: Reply to Mara about the sandbox' }),
    );

    await within(drawer).findByRole('checkbox', {
      name: 'Done: Reply to Mara about the sandbox',
    });
    expect(await headCount()).toBeNull();
    expect(drawerCount()).toBeNull();

    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull();
    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    await within(drawer).findByRole('checkbox', {
      name: 'Mark done: Reply to Mara about the sandbox',
    });
    expect(await headCount()).toBe('1');
    expect(drawerCount()).toBe('1');
    const rows = await storySqlite().select<{ done_at: number | null }>(
      'SELECT done_at FROM reminders WHERE text = ?',
      ['Reply to Mara about the sandbox'],
    );
    expect(rows.map((row) => row.done_at)).toEqual([null]);
  });

  it('lists the meetings on its Meetings tab and opens one in the meeting drawer', async () => {
    const stored = await useAppStore.getState().ensureEventMeeting({ event: KICKOFF, now: NOW });
    if (!stored.isOk) {
      throw new Error('the meeting was not stored');
    }
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: stored.value.id,
      text: 'Three owners for the rollout',
      now: NOW,
    });
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Your list/ }));
    const drawer = await screen.findByRole('region', { name: 'Your list' });

    fireEvent.click(within(drawer).getByRole('tab', { name: 'Meetings' }));
    fireEvent.click(await within(drawer).findByRole('button', { name: /^Northwind kickoff/ }));

    await waitFor(() => {
      const open = useAppStore.getState().drawer;
      expect(open?.kind === 'calendar-meeting' ? open.payload : null).toEqual({
        meetingId: stored.value.id,

        fromEventId: null,
      });
    });
  });

  it('opens the Your list page and the meetings page from its expand icon', async () => {
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Your list/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'Open Your list' }));
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'yourList' });

    useAppStore.getState().back();
    useAppStore
      .getState()
      .openDrawer({ kind: 'calendar-notes', sessionId: null, payload: { tab: 'meetings' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Open Meetings' }));

    expect(useAppStore.getState().meetingsView).toEqual({ kind: 'list' });
  });
});
