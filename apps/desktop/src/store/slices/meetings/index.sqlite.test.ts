vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertWorkspace, listReminderEntriesOfMeeting } from '@goodboy/db';
import { readMeeting } from '@goodboy/db/meetings';
import {
  brandId,
  type CalendarEvent,
  type CalendarSource,
  type CalendarSourceId,
  type MeetingId,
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
} from '../../storyHarness';

const SOURCE: CalendarSource = {
  id: brandId<CalendarSourceId>({ value: 'src-northwind' }),
  kind: 'ics',
  label: 'Northwind team',
  host: 'calendar.northwind.example',
  createdAt: 10,
};

const DAY_MS = 86_400_000;
const NOW = 400 * DAY_MS;

const eventOf = ({ uid, start }: { uid: string; start: number }): CalendarEvent => ({
  id: `${SOURCE.id}:${uid}:${start}`,
  sourceId: SOURCE.id,
  calendarId: 'team',
  uid,
  title: 'Harborline weekly sync',
  start,
  end: start + 3_600_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
});

const SYNC = eventOf({ uid: 'sync@northwind', start: NOW - 2 * DAY_MS });

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type TranscriptParams = {
  readonly meetingId: MeetingId;
  readonly endedDaysAgo: number;
  readonly state?: string;
};

const seedTranscript = async ({
  meetingId,
  endedDaysAgo,
  state = 'stopped',
}: TranscriptParams): Promise<void> => {
  const db = storySqlite();
  const endedAt = NOW - endedDaysAgo * DAY_MS;
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [`cap-${meetingId}`, meetingId, state, endedAt - 60_000, endedAt, endedAt, endedAt],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
     VALUES (?, ?, 1, 'call', 0, 2400000, 'Ship notify-relay on Friday', 1, 1)`,
    [`seg-${meetingId}`, `cap-${meetingId}`],
  );
};

const openedMeetingId = async (): Promise<MeetingId> => {
  const result = await useAppStore.getState().viewMeetingOfEvent({ event: SYNC, now: NOW });
  if (!result.isOk) {
    throw new Error('the meeting did not open');
  }
  return result.value.id;
};

const countOf = async ({ table }: { table: string }): Promise<number> => {
  const rows = await storySqlite().select<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return rows[0]?.n ?? 0;
};

const storedErrors = () =>
  useAppStore
    .getState()
    .notifications.filter((notification) => notification.kind === 'error')
    .map((notification) => notification.title);

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  await db.execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE.id, SOURCE.kind, SOURCE.label, SOURCE.host, 1, 1],
  );
});

describe('the meetings slice', () => {
  it('opens one meeting for an event however often it is opened and keeps its notes', async () => {
    const first = await openedMeetingId();
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: first,
      text: 'Ask Teo about ledger-core',
      now: NOW,
    });
    const second = await openedMeetingId();

    expect(second).toBe(first);
    const page = useAppStore.getState().meetingPage;
    expect(page?.status === 'ready' ? page.detail.notes.map((note) => note.text) : []).toEqual([
      'Ask Teo about ledger-core',
    ]);
  });

  it('stores a note as the same row the pen would write, linked to its meeting', async () => {
    const meetingId = await openedMeetingId();

    const result = await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId,
      text: '  Decision: ship on Friday  ',
      now: NOW,
    });

    expect(result.isOk).toBe(true);
    const stored = await listReminderEntriesOfMeeting({ db: storySqlite(), meetingId });
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      kind: 'note',
      text: 'Decision: ship on Friday',
      trigger: 'none',
      meetingId,
      workspaceId,
    });
  });

  it('keeps the page and shows the error when a note fails to save', async () => {
    const meetingId = await openedMeetingId();
    const db = storySqlite();
    const original = db.execute.bind(db);
    const execute = vi.spyOn(db, 'execute');
    execute.mockImplementation(async (sql, params) => {
      if (sql.includes('INSERT INTO reminders')) {
        throw new Error('disk unavailable');
      }
      return original(sql, params);
    });

    const result = await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId,
      text: 'Lost note',
      now: NOW,
    });
    execute.mockRestore();

    expect(result.isOk).toBe(false);
    expect(await countOf({ table: 'reminders' })).toBe(0);
    await vi.waitFor(() => {
      expect(storedErrors()).toEqual(["Couldn't save the note"]);
    });
    expect(useAppStore.getState().meetingPage?.status).toBe('ready');
  });

  it('refuses an empty note without touching the database', async () => {
    const meetingId = await openedMeetingId();

    const result = await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId,
      text: '   ',
      now: NOW,
    });

    expect(result.isOk).toBe(false);
    expect(await countOf({ table: 'reminders' })).toBe(0);
  });

  it('removes the transcript, report and captures with the meeting and keeps the notes', async () => {
    const meetingId = await openedMeetingId();
    await seedTranscript({ meetingId, endedDaysAgo: 3 });
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId,
      text: 'Keep this line',
      now: NOW,
    });

    const result = await useAppStore.getState().deleteMeetingForGood({ meetingId });

    expect(result.isOk).toBe(true);
    expect(await countOf({ table: 'meetings' })).toBe(0);
    expect(await countOf({ table: 'meeting_captures' })).toBe(0);
    expect(await countOf({ table: 'meeting_segments' })).toBe(0);
    expect(await countOf({ table: 'reminders' })).toBe(1);
    expect(useAppStore.getState().meetingPage).toEqual({ status: 'deleted', meetingId });
  });

  it('shows a page another window deleted as deleted on the next read', async () => {
    const meetingId = await openedMeetingId();
    expect(useAppStore.getState().meetingPage?.status).toBe('ready');
    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [meetingId]);

    await useAppStore.getState().loadMeetingPage({ meetingId });

    expect(useAppStore.getState().meetingPage).toEqual({ status: 'deleted', meetingId });
  });

  it('refuses a write on a meeting that was deleted elsewhere and says why', async () => {
    const meetingId = await openedMeetingId();
    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [meetingId]);

    const result = await useAppStore
      .getState()
      .addMeetingNote({ workspaceId, meetingId, text: 'Late note', now: NOW });

    expect(result.isOk).toBe(false);
    expect(useAppStore.getState().meetingPage).toEqual({ status: 'deleted', meetingId });
  });

  it('deletes every transcript and leaves a meeting that only holds notes', async () => {
    const withText = await openedMeetingId();
    await seedTranscript({ meetingId: withText, endedDaysAgo: 2 });
    const notesEvent = eventOf({ uid: 'notes@northwind', start: NOW - DAY_MS });
    const notesOnly = await useAppStore
      .getState()
      .viewMeetingOfEvent({ event: notesEvent, now: NOW });
    if (!notesOnly.isOk) {
      throw new Error('the meeting did not open');
    }

    const result = await useAppStore.getState().deleteAllMeetingTranscripts();

    expect(result.isOk && result.value).toBe(1);
    expect(await readMeeting({ db: storySqlite(), meetingId: withText })).toBeNull();
    expect(await readMeeting({ db: storySqlite(), meetingId: notesOnly.value.id })).not.toBeNull();
  });

  it('leaves a meeting that is still recording when every transcript is deleted', async () => {
    const live = await openedMeetingId();
    await seedTranscript({ meetingId: live, endedDaysAgo: 0, state: 'recording' });
    const doneEvent = eventOf({ uid: 'done@northwind', start: NOW - DAY_MS });
    const done = await useAppStore.getState().viewMeetingOfEvent({ event: doneEvent, now: NOW });
    if (!done.isOk) {
      throw new Error('the meeting did not open');
    }
    await seedTranscript({ meetingId: done.value.id, endedDaysAgo: 2 });

    const result = await useAppStore.getState().deleteAllMeetingTranscripts();

    expect(result.isOk && result.value).toBe(1);
    expect(await readMeeting({ db: storySqlite(), meetingId: live })).not.toBeNull();
    expect(await readMeeting({ db: storySqlite(), meetingId: done.value.id })).toBeNull();
  });

  it('keeps every meeting when the calendar source it came from is disconnected', async () => {
    const meetingId = await openedMeetingId();
    await seedTranscript({ meetingId, endedDaysAgo: 2 });

    await useAppStore.getState().removeCalendarSource({ sourceId: SOURCE.id });

    const stored = await readMeeting({ db: storySqlite(), meetingId });
    expect(stored).not.toBeNull();
    expect(stored?.sourceId).toBeNull();
    expect(await countOf({ table: 'meeting_segments' })).toBe(1);
  });

  it('lists only meetings that hold something, newest first, across workspaces', async () => {
    const quiet = eventOf({ uid: 'quiet@northwind', start: NOW - 5 * DAY_MS });
    await useAppStore.getState().viewMeetingOfEvent({ event: quiet, now: NOW });
    const older = await openedMeetingId();
    await seedTranscript({ meetingId: older, endedDaysAgo: 1 });
    const newerEvent = eventOf({ uid: 'newer@northwind', start: NOW - DAY_MS });
    const newer = await useAppStore.getState().viewMeetingOfEvent({ event: newerEvent, now: NOW });
    if (!newer.isOk) {
      throw new Error('the meeting did not open');
    }
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: newer.value.id,
      text: 'Note',
      now: NOW,
    });

    await useAppStore.getState().loadMeetings();

    expect(useAppStore.getState().meetingsList?.map((state) => state.meeting.id)).toEqual([
      newer.value.id,
      older,
    ]);
  });

  it('drops a late answer for a meeting the person already left', async () => {
    const first = await openedMeetingId();
    const secondEvent = eventOf({ uid: 'second@northwind', start: NOW - DAY_MS });
    const second = await useAppStore
      .getState()
      .viewMeetingOfEvent({ event: secondEvent, now: NOW });
    if (!second.isOk) {
      throw new Error('the meeting did not open');
    }

    await useAppStore.getState().viewMeeting({ meetingId: first });
    const late = useAppStore.getState().loadMeetingPage({ meetingId: first });
    await useAppStore.getState().viewMeeting({ meetingId: second.value.id });
    await late;

    expect(useAppStore.getState().meetingPage?.meetingId).toBe(second.value.id);
  });
});
