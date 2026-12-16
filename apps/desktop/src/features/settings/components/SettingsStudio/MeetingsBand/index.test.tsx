// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { brandId, type CalendarEvent, type CalendarSourceId, type MeetingId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  resetStorySpies,
  storySpies,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { modelStatusOf } from '../../../../../shared/speechModel/testing/modelStatusOf';
import { MeetingsBand } from '.';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const DAY_MS = 86_400_000;

type EventParams = {
  readonly uid: string;
  readonly title: string;
};

const eventOf = ({ uid, title }: EventParams): CalendarEvent => {
  const start = NOW - 2 * DAY_MS;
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

const SYNC = eventOf({ uid: 'sync@northwind', title: 'Harborline weekly sync' });
const REVIEW = eventOf({ uid: 'review@northwind', title: 'payments-api review' });

let useAppStore: StoryStore;

const callsTo = (command: string): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).length;

const settle = async (): Promise<void> => {
  await act(async () => {
    await Promise.resolve();
  });
};

type TranscriptParams = {
  readonly event: CalendarEvent;
};

const seedTranscript = async ({ event }: TranscriptParams): Promise<void> => {
  const result = await useAppStore.getState().viewMeetingOfEvent({ event, now: NOW });
  if (!result.isOk) {
    throw new Error('the meeting did not open');
  }
  useAppStore.getState().closeMeetings();
  const meetingId: MeetingId = result.value.id;
  const db = storySqlite();
  const endedAt = NOW - DAY_MS;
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

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  resetStorySpies();
  await resetStoryStore();
  Object.defineProperty(window, '__TAURI_INTERNALS__', { configurable: true, value: {} });
  const db = await openStorySqlite();
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  await db.execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('the Meetings band in Settings', () => {
  it('says there are no transcripts once the list is loaded', async () => {
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    render(<MeetingsBand />);

    await screen.findByText('No transcripts yet.');
    expect(screen.queryByRole('button', { name: 'Delete all' })).toBeNull();
  });

  it('shows no transcripts title before the list is loaded', async () => {
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    useAppStore.setState({ loadMeetings: async () => undefined });
    render(<MeetingsBand />);

    await screen.findByText('Speech model ready');
    expect(screen.queryByText('No transcripts yet.')).toBeNull();
  });

  it('hides the speech model row outside the desktop app', async () => {
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
    render(<MeetingsBand />);

    await screen.findByText('No transcripts yet.');
    expect(screen.queryByText('Speech model')).toBeNull();
    expect(screen.queryByText('Checking the speech model.')).toBeNull();
  });

  it('says transcription is not available when the status command fails', async () => {
    stubStoryInvoke({
      transcribe_model_status: () => {
        throw new Error('no helper');
      },
    });
    render(<MeetingsBand />);

    await screen.findByText("Transcription isn't available here.");
    expect(screen.queryByText('Checking the speech model.')).toBeNull();
  });

  it('shows the progress, the privacy line and Cancel while the model downloads', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ state: 'downloading', doneBytes: 287_000_000 }),
      transcribe_model_cancel: () =>
        modelStatusOf({ revision: 2, state: 'idle', message: 'cancelled' }),
    });
    render(<MeetingsBand />);

    await screen.findByText('Downloading the speech model, 50% of 547 MB');
    screen.getByText(/The request carries nothing from your calls or notes/);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel download' }));
    });

    expect(callsTo('transcribe_model_cancel')).toBe(1);
    await screen.findByText('The speech model download was cancelled.');
    screen.getByRole('button', { name: 'Start download' });
  });

  it('shows the failure and Retry download', async () => {
    stubStoryInvoke({
      transcribe_model_status: () =>
        modelStatusOf({ revision: 3, state: 'failed', failure: 'network', message: 'offline' }),
      transcribe_model_retry: () => modelStatusOf({ revision: 4, state: 'downloading' }),
    });
    render(<MeetingsBand />);

    await screen.findByText(/Check your connection/);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry download' }));
    });

    expect(callsTo('transcribe_model_retry')).toBe(1);
  });

  it('says the model is ready with its name and size, and has no action', async () => {
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    render(<MeetingsBand />);

    await screen.findByText('Speech model ready');
    screen.getByText('large-v3-turbo, 547 MB on disk');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Details']);
  });

  it('counts the transcripts and deletes them all after the confirm', async () => {
    await seedTranscript({ event: SYNC });
    await seedTranscript({ event: REVIEW });
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    render(<MeetingsBand />);
    await settle();

    await screen.findByText('2 transcripts, 80 min, on this Mac.');
    fireEvent.click(screen.getByRole('button', { name: 'Delete all' }));
    screen.getByText('Delete every transcript for good?');
    expect(screen.queryByRole('button', { name: 'Delete all' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));

    await screen.findByText('No transcripts yet.');
    await waitFor(() => expect(screen.queryByText('Delete every transcript for good?')).toBeNull());
  });

  it('keeps the transcripts when the confirm is cancelled', async () => {
    await seedTranscript({ event: SYNC });
    stubStoryInvoke({ transcribe_model_status: () => modelStatusOf({ state: 'ready' }) });
    render(<MeetingsBand />);

    await screen.findByText('1 transcript, 40 min, on this Mac.');
    fireEvent.click(screen.getByRole('button', { name: 'Delete all' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    screen.getByRole('button', { name: 'Delete all' });
    screen.getByText('1 transcript, 40 min, on this Mac.');
  });
});
