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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace, listReminderEntriesOfMeeting } from '@goodboy/db';
import { readMeeting } from '@goodboy/db/meetings';
import {
  brandId,
  type CalendarEvent,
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
} from '../../../store/storyHarness';
import { CalendarGrid } from '../../calendar/components/CalendarPage/CalendarGrid';
import { calendarViewOf } from '../../calendar/calendarViewOf';
import { MeetingsBand } from '../../settings/components/SettingsStudio/MeetingsBand';
import { useMeetingsSweep } from '../hooks/useMeetingsSweep';
import { DAY_MS } from '../retentionOf';
import { EventMeetingRow } from '../EventMeetingRow';
import { MeetingsHost } from './MeetingsHost';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();

type EventParams = {
  readonly uid: string;
  readonly title: string;
  readonly startedDaysAgo: number;
};

const eventOf = ({ uid, title, startedDaysAgo }: EventParams): CalendarEvent => {
  const start = NOW - startedDaysAgo * DAY_MS;
  return {
    id: `${SOURCE_ID}:${uid}:${start}`,
    sourceId: SOURCE_ID,
    calendarId: 'team',
    uid,
    title,
    start,
    end: start + 3_600_000,
    isAllDay: false,
    location: null,
    callLink: null,
    isCallLinkTrusted: false,
    attendees: [],
    status: 'confirmed',
    isBusyOnly: false,
  };
};

const SYNC = eventOf({ uid: 'sync@northwind', title: 'Harborline weekly sync', startedDaysAgo: 2 });
const REVIEW = eventOf({
  uid: 'review@northwind',
  title: 'payments-api review',
  startedDaysAgo: 5,
});

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type TranscriptParams = {
  readonly meetingId: MeetingId;
  readonly endedDaysAgo: number;
};

const seedTranscript = async ({ meetingId, endedDaysAgo }: TranscriptParams): Promise<void> => {
  const db = storySqlite();
  const endedAt = NOW - endedDaysAgo * DAY_MS;
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES (?, ?, 'stopped', ?, ?, ?, ?)`,
    [`cap-${meetingId}`, meetingId, endedAt - 60_000, endedAt, endedAt, endedAt],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
     VALUES (?, ?, 1, 'call', 0, 2400000, 'Ship notify-relay on Friday', 1, 1)`,
    [`seg-${meetingId}`, `cap-${meetingId}`],
  );
};

const openedId = async ({ event }: { readonly event: CalendarEvent }): Promise<MeetingId> => {
  const result = await useAppStore.getState().viewMeetingOfEvent({ event, now: NOW });
  if (!result.isOk) {
    throw new Error('the meeting did not open');
  }
  useAppStore.getState().closeMeetings();
  return result.value.id;
};

type FakeObserver = {
  readonly fire: (width: number) => void;
};

const installResizeObserver = (): FakeObserver => {
  const observers: Array<FakeResizeObserver> = [];
  class FakeResizeObserver implements ResizeObserver {
    readonly callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      observers.push(this);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  return {
    fire: (width) => {
      const entry: ResizeObserverEntry = {
        target: document.body,
        contentRect: new DOMRect(0, 0, width, 0),
        borderBoxSize: [],
        contentBoxSize: [],
        devicePixelContentBoxSize: [],
      };
      act(() => {
        for (const observer of observers) {
          observer.callback([entry], observer);
        }
      });
    },
  };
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
  await db.execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the Meetings page', () => {
  it('lists meetings that hold something, newest first, with the same marks everywhere', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: sync,
      text: 'Ask Teo',
      now: NOW,
    });
    await openedId({ event: REVIEW });
    useAppStore.getState().showMeetingList();

    render(<MeetingsHost />);

    const row = await screen.findByRole('button', { name: /Harborline weekly sync/ });
    expect(screen.queryByRole('button', { name: /payments-api review/ })).toBeNull();
    expect(row.querySelector('[data-meeting-mark="notes"]')).not.toBeNull();
    expect(row.querySelector('[data-meeting-mark="transcript"]')).not.toBeNull();
    expect(row.textContent).toContain('Deleted on');
  });

  it('says nothing is there yet when no meeting holds anything', async () => {
    useAppStore.getState().showMeetingList();

    render(<MeetingsHost />);

    expect(
      await screen.findByText('No meeting holds notes, a transcript or a report yet.'),
    ).toBeTruthy();
  });

  it('opens a meeting, saves a note on it and keeps it as the same row the pen writes', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: sync,
      text: 'First',
      now: NOW,
    });
    useAppStore.getState().showMeetingList();
    render(<MeetingsHost />);
    fireEvent.click(await screen.findByRole('button', { name: /Harborline weekly sync/ }));

    const box = await screen.findByLabelText('New note');
    fireEvent.change(box, { target: { value: 'Decision: ship on Friday' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }));

    await waitFor(async () => {
      const stored = await listReminderEntriesOfMeeting({ db: storySqlite(), meetingId: sync });
      expect(stored.map((note) => note.text)).toContain('Decision: ship on Friday');
    });
    expect(await screen.findByText('Decision: ship on Friday')).toBeTruthy();
    expect(screen.getByLabelText('New note')).toHaveProperty('value', '');
  });

  it('shows the transcript read only with You and the call told apart', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync, now: NOW });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Transcript' }));

    expect(await screen.findByText('Ship notify-relay on Friday')).toBeTruthy();
    screen.getByText('Call');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('turns Allow Ask on and off from the side column and writes the choice', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync, now: NOW });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('switch', { name: 'Allow Ask to read this' }));
    await waitFor(async () => {
      expect((await readMeeting({ db: storySqlite(), meetingId: sync }))?.canAskRead).toBe(true);
    });
    screen.getByText(/Each question sends about 4 words/);

    fireEvent.click(await screen.findByRole('switch', { name: 'Stop Ask reading this' }));
    await waitFor(async () => {
      expect((await readMeeting({ db: storySqlite(), meetingId: sync }))?.canAskRead).toBe(false);
    });
  });

  it('keeps a transcript on Keep this transcript and gives the date back when it is turned off', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync, now: NOW });
    render(<MeetingsHost />);

    expect(await screen.findByText(/^Deleted on /)).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Keep this transcript' }));
    await waitFor(() => expect(screen.queryByText(/^Deleted on /)).toBeNull());

    fireEvent.click(screen.getByRole('switch', { name: 'Keep this transcript' }));
    expect(await screen.findByText(/^Deleted on /)).toBeTruthy();
    expect((await readMeeting({ db: storySqlite(), meetingId: sync }))?.keepUntil).toBeNull();
  });

  it('asks before it deletes, says what stays, then shows the page as deleted', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync, now: NOW });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete transcript' }));
    screen.getByText(/Todos and sessions made from action items keep their one line/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await readMeeting({ db: storySqlite(), meetingId: sync })).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Delete transcript' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));

    expect(await screen.findByText('This meeting was deleted.')).toBeTruthy();
    expect(await readMeeting({ db: storySqlite(), meetingId: sync })).toBeNull();
  });

  it('shows This meeting was deleted when another window deleted it and the window gets focus', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync, now: NOW });
    render(<MeetingsHost />);
    await screen.findByRole('tab', { name: 'Notes' });

    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [sync]);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByText('This meeting was deleted.')).toBeTruthy();
  });

  it('stacks the side column under the text below 720 and puts it beside from 720', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    const observer = installResizeObserver();
    await useAppStore.getState().viewMeeting({ meetingId: sync, now: NOW });
    const { container } = render(<MeetingsHost />);
    await screen.findByRole('tab', { name: 'Notes' });
    const page = container.querySelector('[data-meeting-page]');

    observer.fire(719);
    expect(page?.getAttribute('data-layout')).toBe('stacked');

    observer.fire(720);
    expect(page?.getAttribute('data-layout')).toBe('side');
  });
});

describe('the meeting on the calendar card', () => {
  it('shows chips with numbers and the date the transcript goes', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: sync,
      text: 'One',
      now: NOW,
    });
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: sync,
      text: 'Two',
      now: NOW,
    });

    render(<EventMeetingRow event={SYNC} />);

    expect(await screen.findByText('2 notes')).toBeTruthy();
    screen.getByText('Transcript 40 min');
    screen.getByText(/^Deleted on /);
  });

  it('opens the meeting page for the event from Open meeting', async () => {
    render(<EventMeetingRow event={REVIEW} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open meeting' }));

    await waitFor(() => expect(useAppStore.getState().meetingPage?.status).toBe('ready'));
    const view = useAppStore.getState().meetingsView;
    const page = useAppStore.getState().meetingPage;
    expect(view.kind).toBe('meeting');
    expect(page?.status === 'ready' ? page.detail.state.meeting.titleSnapshot : null).toBe(
      'payments-api review',
    );
  });
});

describe('the meeting route', () => {
  it('opens the Meetings studio from the list and from Open meeting, and not twice', async () => {
    expect(useAppStore.getState().appStudio).toBeNull();

    useAppStore.getState().showMeetingList();

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting' });

    const result = await useAppStore.getState().viewMeetingOfEvent({ event: REVIEW, now: NOW });

    expect(result.isOk).toBe(true);
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting' });
    expect(useAppStore.getState().meetingsView.kind).toBe('meeting');
    useAppStore.getState().closeStudio();
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('opens the Meetings studio straight on a meeting from Open meeting', async () => {
    render(<EventMeetingRow event={REVIEW} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open meeting' }));

    await waitFor(() => expect(useAppStore.getState().meetingPage?.status).toBe('ready'));
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting' });
  });
});

describe('the marks on the week grid', () => {
  it('shows a quiet mark on an event that has notes and none on one that has nothing', async () => {
    const sync = await openedId({ event: SYNC });
    await useAppStore.getState().addMeetingNote({
      workspaceId,
      meetingId: sync,
      text: 'Ask Teo',
      now: NOW,
    });
    await useAppStore.getState().loadMeetings({ now: NOW });
    const events = [SYNC, REVIEW];
    const model = calendarViewOf({
      events,
      roles: [],
      now: NOW,
      shown: SYNC.start,
      span: 'week',
      contentWidth: 1400,
    });

    const { container } = render(
      <CalendarGrid
        model={model}
        span="week"
        events={events}
        selectedId={null}
        onSelect={() => undefined}
        onMore={() => undefined}
      />,
    );

    await waitFor(() =>
      expect(
        container.querySelector(`[data-week-block="${SYNC.id}"] [data-meeting-mark="notes"]`),
      ).not.toBeNull(),
    );
    expect(container.querySelector(`[data-week-block="${REVIEW.id}"]`)).not.toBeNull();
    expect(
      container.querySelector(`[data-week-block="${REVIEW.id}"] [data-meeting-marks]`),
    ).toBeNull();
  });
});

describe('the sweep at boot', () => {
  const Boot = () => {
    useMeetingsSweep();
    return null;
  };

  it('removes an old transcript with no meetings page open and warns a week before', async () => {
    const old = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: old, endedDaysAgo: 120 });
    const soon = await openedId({ event: REVIEW });
    await seedTranscript({ meetingId: soon, endedDaysAgo: 86 });

    render(<Boot />);

    await waitFor(async () => {
      expect(await readMeeting({ db: storySqlite(), meetingId: old })).toBeNull();
    });
    await waitFor(() =>
      expect(
        useAppStore
          .getState()
          .notifications.filter(
            (notification) => notification.kind === 'meeting-transcript-expiring',
          ),
      ).toHaveLength(1),
    );
    expect(await readMeeting({ db: storySqlite(), meetingId: soon })).not.toBeNull();
  });
});

describe('the Meetings group in Settings', () => {
  it('says how many transcripts a lower retention removes before it applies, and only then deletes', async () => {
    const old = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: old, endedDaysAgo: 40 });
    const fresh = await openedId({ event: REVIEW });
    await seedTranscript({ meetingId: fresh, endedDaysAgo: 3 });
    render(<MeetingsBand />);
    await waitFor(() => expect(useAppStore.getState().meetingsList?.length).toBe(2));

    fireEvent.click(screen.getByRole('tab', { name: '30 days' }));

    expect(
      await screen.findByText(/Keeping transcripts for 30 days deletes 1 transcript now/),
    ).toBeTruthy();
    expect(await readMeeting({ db: storySqlite(), meetingId: old })).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Delete transcripts' }));

    await waitFor(async () => {
      expect(await readMeeting({ db: storySqlite(), meetingId: old })).toBeNull();
    });
    expect(await readMeeting({ db: storySqlite(), meetingId: fresh })).not.toBeNull();
  });

  it('applies a lower retention at once when it removes nothing', async () => {
    const fresh = await openedId({ event: REVIEW });
    await seedTranscript({ meetingId: fresh, endedDaysAgo: 3 });
    render(<MeetingsBand />);
    await waitFor(() => expect(useAppStore.getState().meetingsList?.length).toBe(1));

    fireEvent.click(screen.getByRole('tab', { name: '30 days' }));

    await waitFor(() =>
      expect(useAppStore.getState().settings['meetings.retentionDays']).toBe('30'),
    );
    expect(screen.queryByText(/deletes \d+ transcript/)).toBeNull();
  });

  it('deletes every transcript after a confirm that names what stays', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 1 });
    render(<MeetingsBand />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete all transcripts' }));

    screen.getByText('Delete every transcript for good?');
    fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));

    await waitFor(async () => {
      expect(await readMeeting({ db: storySqlite(), meetingId: sync })).toBeNull();
    });
  });
});
