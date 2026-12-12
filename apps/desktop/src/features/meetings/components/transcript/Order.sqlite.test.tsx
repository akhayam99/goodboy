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
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

const IN_ORDER = [
  'You: 00:00 Mic zero',
  'Speaker A: 00:06 Call six',
  'You: 00:15 Mic fifteen',
  'Speaker A: 00:15 Call fifteen',
  'You: 00:27 Mic twenty seven | 00:30 Mic thirty | 00:02 Resumed two',
];

const IN_ORDER_MARKDOWN = [
  '[00:00] You: Mic zero',
  '[00:06] Speaker A: Call six',
  '[00:15] You: Mic fifteen',
  '[00:15] Speaker A: Call fifteen',
  '[00:27] You: Mic twenty seven',
  '[00:30] You: Mic thirty',
  '[00:02] You: Resumed two',
].join('\n');

let useAppStore: StoryStore;

const seedShuffled = async ({ meetingId }: { readonly meetingId: MeetingId }): Promise<void> => {
  const db = storySqlite();
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES ('cap-1', ?, 'stopped', ?, ?, 1, 1),
            ('cap-2', ?, 'stopped', ?, ?, 1, 1)`,
    [meetingId, START, START + 60_000, meetingId, START + 120_000, START + 180_000],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
     VALUES ('seg-mic-0', 'cap-1', 0, 'mic', 0, 4000, 'Mic zero', NULL, 1, 1),
            ('seg-mic-15', 'cap-1', 1, 'mic', 15000, 19000, 'Mic fifteen', NULL, 1, 1),
            ('seg-mic-27', 'cap-1', 2, 'mic', 27000, 29000, 'Mic twenty seven', NULL, 1, 1),
            ('seg-call-15', 'cap-1', 3, 'call', 15000, 19000, 'Call fifteen', 'A', 1, 1),
            ('seg-call-6', 'cap-1', 4, 'call', 6000, 12000, 'Call six', 'A', 1, 1),
            ('seg-mic-30', 'cap-1', 5, 'mic', 30000, 33000, 'Mic thirty', NULL, 1, 1),
            ('seg-resumed', 'cap-2', 0, 'mic', 2000, 5000, 'Resumed two', NULL, 1, 1)`,
  );
};

const openTranscript = async (): Promise<void> => {
  const opened = await useAppStore.getState().viewMeetingOfEvent({ event: EVENT, now: NOW });
  if (!opened.isOk) {
    throw new Error('the meeting did not open');
  }
  await seedShuffled({ meetingId: opened.value.id });
  useAppStore.setState({
    calendarDay: {
      range: { from: START, to: START + 1 },
      events: [EVENT],
      cancelled: [],
      hiddenCount: 0,
      failedSources: [],
    },
  });
  await useAppStore.getState().viewMeeting({ meetingId: opened.value.id });
};

const rowsOf = (container: HTMLElement): ReadonlyArray<string> =>
  Array.from(container.querySelectorAll('[data-transcript-turn]')).map((turn) => {
    const rows = Array.from(turn.querySelectorAll('ul > li')).map(
      (row) =>
        `${row.firstElementChild?.textContent ?? ''} ${row.lastElementChild?.textContent ?? ''}`,
    );
    const label = (turn.firstElementChild?.textContent ?? '').replace(/automatic$/, '');
    return `${label}: ${rows.join(' | ')}`;
  });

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
  vi.unstubAllGlobals();
});

describe('transcript order across the two channels', () => {
  it('shows the speaker once per turn, in time order, You before Call on a tie, a resumed capture last', async () => {
    await openTranscript();
    const { container } = render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Transcript' });
    await screen.findByText('Mic zero');

    expect(rowsOf(container)).toEqual(IN_ORDER);
  });

  it('copies the same order as Markdown', async () => {
    await openTranscript();
    const writeText = vi.fn(async (_text: string): Promise<void> => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Copy meeting' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]?.[0] ?? '').toContain(IN_ORDER_MARKDOWN);
  });
});
