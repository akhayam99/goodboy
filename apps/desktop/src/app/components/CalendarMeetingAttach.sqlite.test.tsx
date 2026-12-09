// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { ensureMeeting, readMeeting } from '@goodboy/db/meetings';
import { brandId, type CalendarEvent, type CalendarSourceId, type MeetingId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { attachDismissals } from '../../features/calendar/attachDismissals';
import { CalendarMeetingAttach } from './CalendarMeetingAttach';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const MEETING_ID = brandId<MeetingId>({ value: 'm-call' });
const DAY = new Date(2026, 11, 10).getTime();
const AT = (hour: number, minute: number): number => DAY + (hour * 60 + minute) * 60_000;

const STANDUP: CalendarEvent = {
  id: `${SOURCE_ID}:standup@northwind.example:${AT(9, 0)}`,
  sourceId: SOURCE_ID,
  calendarId: 'team',
  uid: 'standup@northwind.example',
  title: 'Standup',
  start: AT(9, 0),
  end: AT(9, 30),
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  attachDismissals.clear();
  await resetStoryStore();
  const db = await openStorySqlite();
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  await db.execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
  await ensureMeeting({
    db,
    meeting: {
      id: MEETING_ID,
      sourceId: null,
      eventUid: 'adhoc:discord:1:1',
      occurrenceDate: AT(9, 5),
      titleSnapshot: 'Discord call, 09:05',
      startAt: AT(9, 5),
      endAt: AT(9, 41),
      createdAt: 1,
      updatedAt: 1,
    },
  });
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES ('cap-1', ?, 'stopped', ?, ?, 1, 1)`,
    [MEETING_ID, AT(9, 5), AT(9, 41)],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
     VALUES ('seg-1', 'cap-1', 1, 'call', 0, 2160000, 'Ship notify-relay on Friday', 1, 1)`,
  );
  stubStoryInvoke({ calendar_list_events: { items: [STANDUP], failedSources: [] } });
  useAppStore.setState({
    calendarDay: {
      range: { from: DAY, to: DAY + 86_400_000 },
      events: [STANDUP],
      cancelled: [],
      hiddenCount: 0,
      failedSources: [],
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

const keyOfStored = async () => {
  const meeting = await readMeeting({ db: storySqlite(), meetingId: MEETING_ID });
  return meeting === null ? null : `${meeting.sourceId ?? 'none'}:${meeting.eventUid}`;
};

describe('attaching a heard call to the event it ran during', () => {
  it('attaches the call to the event and keeps its capture', async () => {
    render(<CalendarMeetingAttach meetingId={MEETING_ID} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Attach to Standup' }));

    await screen.findByText('Attached to Standup');
    expect(await keyOfStored()).toBe(`${SOURCE_ID}:standup@northwind.example`);
    const captures = await storySqlite().select('SELECT id FROM meeting_captures');
    expect(captures).toEqual([{ id: 'cap-1' }]);
  });

  it('undoes the attach and puts the call back as its own meeting', async () => {
    render(<CalendarMeetingAttach meetingId={MEETING_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attach to Standup' }));
    await screen.findByText('Attached to Standup');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    });

    await waitFor(async () => expect(await keyOfStored()).toBe('none:adhoc:discord:1:1'));
    const meeting = await readMeeting({ db: storySqlite(), meetingId: MEETING_ID });
    expect(meeting?.titleSnapshot).toBe('Discord call, 09:05');
    expect(meeting?.startAt).toBe(AT(9, 5));
    expect(screen.queryByText('Attached to Standup')).toBeNull();
  });

  it('keeps the call separate and writes nothing', async () => {
    render(<CalendarMeetingAttach meetingId={MEETING_ID} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Keep it separate' }));

    expect(screen.queryByRole('button', { name: 'Attach to Standup' })).toBeNull();
    expect(await keyOfStored()).toBe('none:adhoc:discord:1:1');
  });

  it('proposes nothing when no event overlaps the call', async () => {
    useAppStore.setState({
      calendarDay: {
        range: { from: DAY, to: DAY + 86_400_000 },
        events: [],
        cancelled: [],
        hiddenCount: 0,
        failedSources: [],
      },
    });
    render(<CalendarMeetingAttach meetingId={MEETING_ID} />);

    await waitFor(() => expect(useAppStore.getState().meetingsList).not.toBeNull());
    expect(screen.queryByRole('button', { name: /Attach to/ })).toBeNull();
  });
});
