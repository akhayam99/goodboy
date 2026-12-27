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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace, listReminderEntriesOfMeeting } from '@goodboy/db';
import { readMeeting, readMeetingReport } from '@goodboy/db/meetings';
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
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { CalendarGrid } from '../../calendar/components/CalendarPage/CalendarGrid';
import { calendarViewOf } from '../../calendar/calendarViewOf';
import { MeetingsBand } from '../../settings/components/SettingsStudio/MeetingsBand';
import { EventMeetingRow } from '../EventMeetingRow';
import { MeetingPage } from './MeetingPage';
import { MeetingsHost } from './MeetingsHost';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const DAY_MS = 86_400_000;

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
  });

  it('says nothing is there yet when no meeting holds anything', async () => {
    useAppStore.getState().showMeetingList();

    render(<MeetingsHost />);

    expect(await screen.findByText('No meeting notes yet.')).toBeTruthy();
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

  it('shows Save note only after typing, as a secondary button, and saves on Cmd Enter', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);

    const box = await screen.findByLabelText('New note');
    expect(screen.queryByRole('button', { name: 'Save note' })).toBeNull();
    expect(screen.queryByText('No notes yet.')).toBeNull();
    fireEvent.change(box, { target: { value: 'Ask Teo about payments-api' } });
    expect(screen.getByRole('button', { name: 'Save note' }).getAttribute('data-variant')).toBe(
      'secondary',
    );

    fireEvent.keyDown(box, { key: 'Enter', metaKey: true });

    await waitFor(async () => {
      const stored = await listReminderEntriesOfMeeting({ db: storySqlite(), meetingId: sync });
      expect(stored.map((note) => note.text)).toEqual(['Ask Teo about payments-api']);
    });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save note' })).toBeNull());
  });

  it('shows the transcript read only with You and the call told apart', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);

    await screen.findByRole('heading', { name: 'Transcript' });

    expect(await screen.findByText('Ship notify-relay on Friday')).toBeTruthy();
    screen.getByText('Call');
    expect(
      document.querySelector('[data-meeting-transcript] textarea, [data-meeting-transcript] input'),
    ).toBeNull();
  });

  it('keeps Copy and Delete in the page head menu and draws no Saved line', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    const { container } = render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });

    expect(container.querySelector('[data-meeting-bar]')).toBeNull();
    expect(screen.queryByText(/^Saved/)).toBeNull();
    screen.getByRole('button', { name: 'Write report' });
    fireEvent.click(screen.getByRole('button', { name: 'Meeting actions' }));
    screen.getByRole('menuitem', { name: 'Copy meeting' });
    screen.getByRole('menuitem', { name: 'Delete transcript' });
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText(/^Deleted on /)).toBeNull();
  });

  it('writes the report from the rail only on a click, with the agent that is shown', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    useAppStore.setState({ ...connectedAnthropicState() });
    const reply = {
      type: 'result',
      subtype: 'success',
      is_error: false,
      result: JSON.stringify({
        summary: 'The team agreed to ship notify-relay on Friday.',
        decisions: [],
        actions: [],
      }),
    };
    stubStoryInvoke({
      meeting_report_run: {
        stdout: JSON.stringify(reply),
        stderr: '',
        exitCode: 0,
        isTimedOut: false,
        isHistoryOff: true,
      },
    });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });
    const ran = () =>
      storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'meeting_report_run');
    expect(ran()).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await waitFor(async () => {
      expect(await readMeetingReport({ db: storySqlite(), meetingId: sync })).not.toBeNull();
    });
    expect(ran()).toHaveLength(1);
    expect(ran()[0]?.[1]).toMatchObject({ args: { providerId: 'anthropic' } });
    expect(await screen.findByText(/ship notify-relay on Friday/)).toBeTruthy();
  });

  it('creates with a chip as the hint, then writes again and offers Undo back to the first report', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    useAppStore.setState({ ...connectedAnthropicState() });
    const replyOf = ({ summary }: { summary: string }) => ({
      stdout: JSON.stringify({
        type: 'result',
        subtype: 'success',
        is_error: false,
        result: JSON.stringify({ summary, decisions: [], actions: [] }),
      }),
      stderr: '',
      exitCode: 0,
      isTimedOut: false,
      isHistoryOff: true,
    });
    stubStoryInvoke({ meeting_report_run: replyOf({ summary: 'The first report.' }) });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });

    fireEvent.change(screen.getByRole('textbox', { name: 'What should the report cover?' }), {
      target: { value: 'A short update for the client' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await screen.findByText('The first report.');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    const firstCall = storySpies.tauriInvoke.mock.calls.find(
      ([command]) => command === 'meeting_report_run',
    );
    expect(JSON.stringify(firstCall)).toContain('A short update for the client');

    expect(screen.queryByRole('button', { name: 'Write report' })).toBeNull();
    stubStoryInvoke({ meeting_report_run: replyOf({ summary: 'The second report.' }) });
    fireEvent.click(screen.getByRole('button', { name: 'Write again' }));
    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));
    await screen.findByRole('button', { name: 'Undo' });
    expect((await readMeetingReport({ db: storySqlite(), meetingId: sync }))?.summary).toBe(
      'The second report.',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(async () => {
      expect((await readMeetingReport({ db: storySqlite(), meetingId: sync }))?.summary).toBe(
        'The first report.',
      );
    });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull());
  });

  it('shows the failure in the report rail, keeps the report, and Retry report runs the same hint again', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    useAppStore.setState({ ...connectedAnthropicState() });
    stubStoryInvoke({
      meeting_report_run: {
        stdout: '',
        stderr: 'Credit balance is too low',
        exitCode: 1,
        isTimedOut: false,
        isHistoryOff: true,
      },
    });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });

    fireEvent.change(screen.getByRole('textbox', { name: 'What should the report cover?' }), {
      target: { value: 'Open questions and risks' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await screen.findByText(/Claude is out of credit/);
    expect(await readMeetingReport({ db: storySqlite(), meetingId: sync })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'What should the report cover?' })).toHaveProperty(
      'value',
      'Open questions and risks',
    );
    stubStoryInvoke({
      meeting_report_run: {
        stdout: JSON.stringify({
          type: 'result',
          subtype: 'success',
          is_error: false,
          result: JSON.stringify({ summary: 'It worked.', decisions: [], actions: [] }),
        }),
        stderr: '',
        exitCode: 0,
        isTimedOut: false,
        isHistoryOff: true,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry report' }));

    await waitFor(async () => {
      expect((await readMeetingReport({ db: storySqlite(), meetingId: sync }))?.summary).toBe(
        'It worked.',
      );
    });
    const calls = storySpies.tauriInvoke.mock.calls.filter(
      ([command]) => command === 'meeting_report_run',
    );
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1])).toContain('Open questions and risks');
  });

  it('keeps the earlier report under a failed Write again, says why, and Retry report replaces it', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    useAppStore.setState({ ...connectedAnthropicState() });
    await storySqlite().execute(
      `INSERT INTO meeting_reports (id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json, created_at, updated_at)
       VALUES (?, ?, 'anthropic', 'sonnet', 10, 'Harborline keeps the Friday cutover', '[]', '[]', 1, 1)`,
      [`rep-${sync}`, sync],
    );
    stubStoryInvoke({
      meeting_report_run: {
        stdout: '',
        stderr: 'Credit balance is too low',
        exitCode: 1,
        isTimedOut: false,
        isHistoryOff: true,
      },
    });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByText('Harborline keeps the Friday cutover');
    expect(screen.queryByRole('button', { name: 'Write report' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Write again' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'What should the report cover?' }), {
      target: { value: 'Northwind risks' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await screen.findByText(/Claude is out of credit/);
    screen.getByText('Your earlier report is kept.');
    screen.getByText('Harborline keeps the Friday cutover');
    expect(screen.getByRole('textbox', { name: 'What should the report cover?' })).toHaveProperty(
      'value',
      'Northwind risks',
    );
    stubStoryInvoke({
      meeting_report_run: {
        stdout: JSON.stringify({
          type: 'result',
          subtype: 'success',
          is_error: false,
          result: JSON.stringify({ summary: 'It worked.', decisions: [], actions: [] }),
        }),
        stderr: '',
        exitCode: 0,
        isTimedOut: false,
        isHistoryOff: true,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry report' }));

    await screen.findByText('It worked.');
    expect(screen.queryByText('Your earlier report is kept.')).toBeNull();
    const calls = storySpies.tauriInvoke.mock.calls.filter(
      ([command]) => command === 'meeting_report_run',
    );
    expect(JSON.stringify(calls[1])).toContain('Northwind risks');
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await screen.findByText('Harborline keeps the Friday cutover');
  });

  it('deletes at once with no confirm, names what stays in the Undo bar, and Undo brings it back', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete transcript' }));

    expect(await screen.findByText('This meeting was deleted.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete for good' })).toBeNull();
    screen.getByText(/Deleted 40 minutes of text, the speaker names and the report\./);
    screen.getByText(/Todos and sessions made from action items keep their one line/);
    screen.getByText(/The two newest database backups made before an update may hold the text/);
    expect(await readMeeting({ db: storySqlite(), meetingId: sync })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(await screen.findByRole('heading', { name: 'Transcript' })).toBeTruthy();
    expect(screen.queryByText('This meeting was deleted.')).toBeNull();
    expect(await readMeeting({ db: storySqlite(), meetingId: sync })).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Meeting actions' }));
    screen.getByRole('menuitem', { name: 'Copy meeting' });
    screen.getByRole('menuitem', { name: 'Delete transcript' });
  });

  it('says how long Undo works, then drops it and says the delete is final with what stays', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete transcript' }));

    await screen.findByText(/Undo works for 30 seconds\./);
    act(() => {
      useAppStore.setState({ meetingUndos: {} });
    });

    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    screen.getByText(/this delete is final\./);
    screen.getByText(/The two newest database backups made before an update may hold the text/);
    screen.getByText(/Todos and sessions made from action items keep their one line/);
  });

  it('starts the Undo line with the report when a meeting held only a report', async () => {
    const sync = await openedId({ event: SYNC });
    await storySqlite().execute(
      `INSERT INTO meeting_reports (id, meeting_id, provider, model, words_sent, summary, decisions_json, actions_json, created_at, updated_at)
       VALUES (?, ?, 'claude', 'sonnet', 10, 'Ship notify-relay on Friday', '[]', '[]', 1, 1)`,
      [`rep-${sync}`, sync],
    );
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete transcript' }));

    await screen.findByText(/Deleted the report and the speaker names\./);
    expect(screen.queryByText(/Deleted 0 minutes/)).toBeNull();
  });

  it('blocks Delete on a meeting that is being transcribed and says where to Stop', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 0 });
    await storySqlite().execute(
      "UPDATE meeting_captures SET state = 'recording' WHERE meeting_id = ?",
      [sync],
    );
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);

    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    const item = await screen.findByRole('menuitem', { name: 'Delete transcript' });

    expect(item.getAttribute('aria-description')).toBe('Stop the transcript first.');
    fireEvent.click(item);
    await act(async () => undefined);
    expect(useAppStore.getState().meetingPage?.status).toBe('ready');
  });

  it('loads the page of a meeting again when a drawer left another meeting in the slot', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    useAppStore.setState({
      meetingPage: { status: 'loading', meetingId: brandId({ value: 'meeting-other' }) },
    });
    render(<MeetingsHost />);

    await waitFor(() => expect(useAppStore.getState().meetingPage?.meetingId).toBe(sync));
    expect(await screen.findByRole('heading', { name: 'Notes' })).toBeTruthy();
  });

  it('shows no Undo for a meeting that another window deleted', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });
    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [sync]);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByText('This meeting was deleted.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('opens the meetings list from Show meetings on the full page, not an unseen drawer', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });
    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [sync]);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Show meetings' }));

    expect(useAppStore.getState().meetingsView.kind).toBe('list');
    expect(useAppStore.getState().drawer).toBeNull();
  });

  it('shows This meeting was deleted when another window deleted it and the window gets focus', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 2 });
    await useAppStore.getState().viewMeeting({ meetingId: sync });
    render(<MeetingsHost />);
    await screen.findByRole('heading', { name: 'Notes' });

    await storySqlite().execute('DELETE FROM meetings WHERE id = ?', [sync]);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    expect(await screen.findByText('This meeting was deleted.')).toBeTruthy();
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

    render(<EventMeetingRow event={SYNC} isReportFilled />);

    expect(await screen.findByText('2 notes')).toBeTruthy();
    screen.getByText('Transcript 40 min');
  });

  it('swaps the event drawer for the meeting drawer from Open meeting', async () => {
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    useAppStore
      .getState()
      .openDrawer({ kind: 'calendar-event', sessionId: null, payload: { eventId: REVIEW.id } });
    render(<EventMeetingRow event={REVIEW} isReportFilled />);

    fireEvent.click(screen.getByRole('button', { name: 'Open meeting' }));

    await waitFor(() => expect(useAppStore.getState().meetingPage?.status).toBe('ready'));
    const drawer = useAppStore.getState().drawer;
    const page = useAppStore.getState().meetingPage;
    expect(drawer?.kind === 'calendar-meeting' ? drawer.payload : null).toEqual({
      meetingId: page?.meetingId,

      fromEventId: REVIEW.id,
    });
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendar' });
    expect(page?.status === 'ready' ? page.detail.state.meeting.titleSnapshot : null).toBe(
      'payments-api review',
    );
  });
});

describe('the meeting route', () => {
  it('opens the Meetings studio from the list and from a meeting, and not twice', async () => {
    expect(useAppStore.getState().appStudio).toBeNull();

    useAppStore.getState().showMeetingList();

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting', meetingId: null });

    const result = await useAppStore.getState().viewMeetingOfEvent({ event: REVIEW, now: NOW });

    expect(result.isOk).toBe(true);
    const meetingId = result.isOk ? result.value.id : null;
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting', meetingId });
    expect(useAppStore.getState().meetingsView.kind).toBe('meeting');
    useAppStore.getState().closeStudio();
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting', meetingId: null });
    useAppStore.getState().closeStudio();
    expect(useAppStore.getState().appStudio).toBeNull();
  });
});

describe('the meeting page while it loads', () => {
  it('draws its own skeleton after 150 ms and never titles itself Meetings', async () => {
    const id = await openedId({ event: SYNC });
    useAppStore.getState().showMeeting({ meetingId: id });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    render(<MeetingPage meetingId={id} />);

    expect(screen.queryByRole('status')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(150);
    });

    screen.getByRole('status', { name: 'Loading the meeting' });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Meeting');
    expect(document.querySelector('[data-slot="back"]')?.textContent).toBe('Back to Meetings');

    vi.useRealTimers();
    await act(async () => {
      await useAppStore.getState().loadMeetingPage({ meetingId: id });
    });
    await waitFor(() => screen.getByText('Harborline weekly sync'));
    expect(screen.queryByRole('status', { name: 'Loading the meeting' })).toBeNull();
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
    await useAppStore.getState().loadMeetings();
    const quiet = eventOf({
      uid: 'quiet@northwind',
      title: 'payments-api review',
      startedDaysAgo: 2,
    });
    const events = [SYNC, quiet];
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
        notes={[]}
        selectedId={null}
        onSelect={() => undefined}
      />,
    );

    await waitFor(() =>
      expect(
        container.querySelector(`[data-week-block="${SYNC.id}"] [data-meeting-mark="notes"]`),
      ).not.toBeNull(),
    );
    expect(container.querySelector(`[data-week-block="${quiet.id}"]`)).not.toBeNull();
    expect(
      container.querySelector(`[data-week-block="${quiet.id}"] [data-meeting-marks]`),
    ).toBeNull();
  });
});

describe('the Meetings group in Settings', () => {
  it('deletes every transcript after a confirm that names what stays', async () => {
    const sync = await openedId({ event: SYNC });
    await seedTranscript({ meetingId: sync, endedDaysAgo: 1 });
    render(<MeetingsBand />);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete all' }));

    screen.getByText('Delete every transcript for good?');
    fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }));

    await waitFor(async () => {
      expect(await readMeeting({ db: storySqlite(), meetingId: sync })).toBeNull();
    });
  });
});
