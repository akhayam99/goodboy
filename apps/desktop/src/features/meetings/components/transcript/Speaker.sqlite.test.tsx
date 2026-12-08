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
import { listMeetingSpeakers } from '@goodboy/db/meetings';
import { brandId, type CalendarEvent, type CalendarSourceId, type MeetingId } from '@goodboy/types';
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
import { MeetingsHost } from '../MeetingsHost';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const START = NOW - 86_400_000;

const EVENT: CalendarEvent = {
  id: `${SOURCE_ID}:sync@northwind:${START}`,
  sourceId: SOURCE_ID,
  calendarId: 'team',
  uid: 'sync@northwind',
  title: 'Harborline weekly sync',
  start: START,
  end: START + 3_600_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [
    { name: 'Ada Acme', status: 'accepted', isOrganizer: false, isYou: false },
    { name: 'Teo Cascadia', status: 'pending', isOrganizer: false, isYou: false },
  ],
  status: 'confirmed',
  isBusyOnly: false,
};

let useAppStore: StoryStore;

const seedCallLines = async ({ meetingId }: { readonly meetingId: MeetingId }): Promise<void> => {
  const db = storySqlite();
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES ('cap-1', ?, 'stopped', ?, ?, 1, 1)`,
    [meetingId, START, START + 60_000],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
     VALUES ('seg-1', 'cap-1', 1, 'call', 0, 5000, 'Ship notify-relay on Friday', 'A', 1, 1),
            ('seg-2', 'cap-1', 2, 'call', 5000, 9000, 'Agreed, payments-api waits', 'B', 1, 1)`,
  );
};

const seedMicLines = async ({ meetingId }: { readonly meetingId: MeetingId }): Promise<void> => {
  const db = storySqlite();
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES ('cap-1', ?, 'stopped', ?, ?, 1, 1)`,
    [meetingId, START, START + 60_000],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
     VALUES ('seg-1', 'cap-1', 1, 'mic', 0, 5000, 'Is ledger-core ready for Harborline', NULL, 1, 1),
            ('seg-2', 'cap-1', 2, 'mic', 6000, 9000, 'Acme asked about the invoice', 'room', 1, 1),
            ('seg-3', 'cap-1', 3, 'call', 9000, 12000, 'Ship notify-relay on Friday', 'A', 1, 1)`,
  );
};

const seedRoomOnly = async ({ meetingId }: { readonly meetingId: MeetingId }): Promise<void> => {
  const db = storySqlite();
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES ('cap-1', ?, 'stopped', ?, ?, 1, 1)`,
    [meetingId, START, START + 60_000],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
     VALUES ('seg-1', 'cap-1', 1, 'mic', 0, 5000, 'Is ledger-core ready for Harborline', NULL, 1, 1),
            ('seg-2', 'cap-1', 2, 'mic', 6000, 9000, 'Acme asked about the invoice', 'room', 1, 1)`,
  );
};

type OpenParams = {
  readonly seed: (params: { readonly meetingId: MeetingId }) => Promise<void>;
};

const openTranscript = async (
  { seed }: OpenParams = { seed: seedCallLines },
): Promise<MeetingId> => {
  const opened = await useAppStore.getState().viewMeetingOfEvent({ event: EVENT, now: NOW });
  if (!opened.isOk) {
    throw new Error('the meeting did not open');
  }
  const meetingId = opened.value.id;
  await seed({ meetingId });
  useAppStore.setState({
    calendarDay: {
      range: { from: START, to: START + 1 },
      events: [EVENT],
      cancelled: [],
      hiddenCount: 0,
      failedSources: [],
    },
  });
  await useAppStore.getState().viewMeeting({ meetingId });
  render(<MeetingsHost />);
  fireEvent.click(await screen.findByRole('tab', { name: 'Transcript' }));
  return meetingId;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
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
});

describe('who said what on the meeting page', () => {
  it('labels matched voices automatic and never names a person on its own', async () => {
    await openTranscript();

    expect(await screen.findByText('Speaker A')).toBeTruthy();
    screen.getByText('Speaker B');
    expect(screen.getAllByText('automatic')).toHaveLength(2);
    screen.getByText(/guessed from the audio/);
  });

  it('shows You for my own voice and Room for a voice on my mic that is not mine', async () => {
    await openTranscript({ seed: seedMicLines });

    expect(await screen.findByText('You')).toBeTruthy();
    screen.getByText('Room');
    screen.getByText('Speaker A');
    expect(screen.queryByRole('button', { name: 'Name this speaker: Room' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Name this speaker: You' })).toBeNull();
    screen.getByText(/guessed from the audio/);
  });

  it('shows Room without the automatic note when no call line was labelled', async () => {
    await openTranscript({ seed: seedRoomOnly });

    expect(await screen.findByText('Room')).toBeTruthy();
    expect(screen.queryByText(/guessed from the audio/)).toBeNull();
  });

  it('names a speaker from the invite list, then Undo gives the automatic label back', async () => {
    const meetingId = await openTranscript();

    fireEvent.click(await screen.findByRole('button', { name: 'Name this speaker: Speaker A' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ada Acme' }));

    expect(await screen.findByRole('button', { name: 'Name this speaker: Ada Acme' })).toBeTruthy();
    expect(
      (await listMeetingSpeakers({ db: storySqlite(), meetingId })).map((row) => row.name),
    ).toEqual(['Ada Acme']);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(
      await screen.findByRole('button', { name: 'Name this speaker: Speaker A' }),
    ).toBeTruthy();
    expect(await listMeetingSpeakers({ db: storySqlite(), meetingId })).toEqual([]);
  });

  it('names someone who was not invited', async () => {
    const meetingId = await openTranscript();

    fireEvent.click(await screen.findByRole('button', { name: 'Name this speaker: Speaker B' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Someone else' }));
    fireEvent.change(screen.getByLabelText('Speaker name'), { target: { value: 'Nia Northwind' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));

    await waitFor(async () => {
      const rows = await listMeetingSpeakers({ db: storySqlite(), meetingId });
      expect(rows.map((row) => row.name)).toEqual(['Nia Northwind']);
    });
  });

  it('writes nothing for a meeting that was deleted meanwhile', async () => {
    const meetingId = await openTranscript();
    fireEvent.click(await screen.findByRole('button', { name: 'Name this speaker: Speaker A' }));
    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [meetingId]);

    fireEvent.click(await screen.findByRole('button', { name: 'Ada Acme' }));

    await waitFor(async () => {
      expect(await listMeetingSpeakers({ db: storySqlite(), meetingId })).toEqual([]);
    });
    expect(await screen.findByText('This meeting was deleted.')).toBeTruthy();
  });
});
