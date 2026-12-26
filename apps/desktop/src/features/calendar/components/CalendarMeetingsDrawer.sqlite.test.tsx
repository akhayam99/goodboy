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

const showPage = () =>
  render(
    <ToastProvider>
      <UndoToastBridge />
      <CalendarPage workspaceId={workspaceId} />
      <DrawerHost slot="detail" />
    </ToastProvider>,
  );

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

describe('the meetings drawer of the Calendar', () => {
  it('lists the meetings, opens one in its drawer, and closes from its button', async () => {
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
    fireEvent.click(await screen.findByRole('button', { name: 'Meetings' }));
    const drawer = await screen.findByRole('region', { name: 'Meetings' });

    fireEvent.click(await within(drawer).findByRole('button', { name: /^Northwind kickoff/ }));
    await waitFor(() => {
      const open = useAppStore.getState().drawer;
      expect(open?.kind === 'calendar-meeting' ? open.payload : null).toEqual({
        meetingId: stored.value.id,
        fromEventId: null,
      });
    });
  });

  it('opens and closes from its button, and opens the meetings page', async () => {
    showPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Meetings' }));
    await screen.findByRole('region', { name: 'Meetings' });
    fireEvent.click(screen.getByRole('button', { name: 'Meetings' }));
    expect(useAppStore.getState().drawer).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Meetings' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Open Meetings' }));
    expect(useAppStore.getState().meetingsView).toEqual({ kind: 'list' });
  });
});

describe('reminders in the week', () => {
  it('shows a reminder at its hour, opens it under the pen, and drops it when it is done', async () => {
    const add = async ({ text, dueAt }: LineParams): Promise<void> => {
      await useAppStore.getState().addCaptureEntry({
        workspaceId,
        kind: dueAt === null ? 'todo' : 'reminder',
        text,
        trigger: dueAt === null ? 'none' : 'time',
        dueAt,
        target: null,
        meeting: null,
        repoPath: null,
        isUndoable: false,
      });
    };
    await add({ text: 'Reply to Mara about the sandbox', dueAt: NOW + HOUR_MS });
    await add({ text: 'Too late for the week', dueAt: NOW - HOUR_MS });
    await add({ text: 'No hour, not in the week', dueAt: null });
    showPage();

    fireEvent.click(
      await screen.findByRole('button', {
        name: '15:20 Reminder: Reply to Mara about the sandbox',
      }),
    );
    expect(document.querySelectorAll('[data-week-line]')).toHaveLength(1);
    const { entryId } = useAppStore.getState().notesPanel;
    expect(useAppStore.getState().captureEntries.find(({ id }) => id === entryId)?.text).toBe(
      'Reply to Mara about the sandbox',
    );
    if (entryId === null) {
      throw new Error('the reminder did not open');
    }

    await act(async () => {
      await useAppStore.getState().markCaptureDone({ workspaceId, entryId });
    });
    expect(document.querySelectorAll('[data-week-line]')).toHaveLength(0);
  });
});
