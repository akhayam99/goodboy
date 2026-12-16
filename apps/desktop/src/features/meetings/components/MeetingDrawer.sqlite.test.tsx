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
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { readMeeting } from '@goodboy/db/meetings';
import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type MeetingId,
  type MeetingRecorderSnapshot,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { DrawerHost } from '../../../app/components/DrawerHost';
import { ChipRecorderFeed } from '../../../app/components/ChipRecorderFeed';
import { NowChip } from '../../../app/components/AppTopBar/NowChip';
import { openChipMeeting } from '../../calendar/chip/openChipMeeting';
import { modelStatusOf } from '../../../shared/speechModel/testing/modelStatusOf';
import { MeetingsHost } from './MeetingsHost';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = new Date(2026, 11, 7, 14, 20, 0).getTime();
const HOUR_MS = 3_600_000;
const SPOKEN = 'Ship notify-relay on Friday';

type EventParams = {
  readonly uid: string;
  readonly title: string;
  readonly start: number;
};

const eventOf = ({ uid, title, start }: EventParams): CalendarEvent => ({
  id: `${SOURCE_ID}:${uid}:${start}`,
  sourceId: SOURCE_ID,
  calendarId: 'team',
  uid,
  title,
  start,
  end: start + HOUR_MS,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
});

const ACME = eventOf({
  uid: 'onboarding@acme',
  title: 'Acme onboarding',
  start: NOW - HOUR_MS / 3,
});
const NORTHWIND = eventOf({
  uid: 'kickoff@northwind',
  title: 'Northwind kickoff',
  start: NOW - 3 * HOUR_MS,
});

const snapshotOf = (overrides: Partial<MeetingRecorderSnapshot>): MeetingRecorderSnapshot => ({
  state: 'idle',
  revision: 3,
  meetingKey: null,
  elapsedMs: 61_000,
  mic: 'capturing',
  system: 'capturing',
  failure: null,
  notice: null,
  engine: 'ready',
  segmentCount: 2,
  hasHeardCall: true,
  isCaptureAvailable: true,
  isMicPaused: false,
  pauseCause: null,
  leaveEndAt: null,
  leftAt: null,
  rejoinUntil: null,
  keepGoingUntil: null,
  ...overrides,
});

let useAppStore: StoryStore;

type MeetingParams = {
  readonly event: CalendarEvent;
};

const meetingOf = async ({ event }: MeetingParams): Promise<MeetingId> => {
  const result = await useAppStore.getState().ensureEventMeeting({ event, now: NOW });
  if (!result.isOk) {
    throw new Error('the meeting was not stored');
  }
  return result.value.id;
};

type TranscriptParams = {
  readonly meetingId: MeetingId;
};

const seedTranscript = async ({ meetingId }: TranscriptParams): Promise<void> => {
  const db = storySqlite();
  const endedAt = NOW - 60_000;
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES (?, ?, 'stopped', ?, ?, ?, ?)`,
    [`cap-${meetingId}`, meetingId, endedAt - 60_000, endedAt, endedAt, endedAt],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
     VALUES (?, ?, 1, 'call', 0, 2400000, ?, 1, 1)`,
    [`seg-${meetingId}`, `cap-${meetingId}`, SPOKEN],
  );
};

type StubParams = {
  readonly recorder: MeetingRecorderSnapshot;
};

const stub = ({ recorder }: StubParams): void => {
  stubStoryInvoke({
    meeting_recorder_state: recorder,
    calendar_list_events: { items: [ACME, NORTHWIND], failedSources: [] },
    calendar_chip_act: null,
    transcribe_model_status: () => modelStatusOf({ state: 'ready' }),
    transcribe_set_language: 'auto',
  });
};

const pageTitle = (): string | null => {
  const page = useAppStore.getState().meetingPage;
  return page?.status === 'ready' ? page.detail.state.meeting.titleSnapshot : null;
};

const drawerPayload = () => {
  const drawer = useAppStore.getState().drawer;
  return drawer?.kind === 'calendar-meeting' ? drawer.payload : null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  await resetStoryStore();
  const db = await openStorySqlite();
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  await db.execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
  stub({ recorder: snapshotOf({}) });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

afterAll(() => {
  vi.useRealTimers();
});

describe('the meeting page history', () => {
  it('goes Back from one meeting page to the meeting before it', async () => {
    const acme = await meetingOf({ event: ACME });
    const northwind = await meetingOf({ event: NORTHWIND });
    render(<MeetingsHost />);

    await act(() => useAppStore.getState().viewMeeting({ meetingId: acme }));
    await act(() => useAppStore.getState().viewMeeting({ meetingId: northwind }));
    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'calendarMeeting',
      meetingId: northwind,
    });

    act(() => useAppStore.getState().back());

    await waitFor(() => expect(pageTitle()).toBe('Acme onboarding'));
    expect(useAppStore.getState().meetingsView).toEqual({
      kind: 'meeting',
      meetingId: acme,
    });
  });

  it('reads a saved meeting page without an id as the meetings list', async () => {
    render(<MeetingsHost />);

    act(() => useAppStore.getState().navigate({ studio: { kind: 'calendarMeeting' } }));

    await waitFor(() => expect(useAppStore.getState().meetingsView).toEqual({ kind: 'list' }));
  });
});

describe('the meeting drawer', () => {
  it('opens on the Report tab with Notes and Transcript one click away', async () => {
    const acme = await meetingOf({ event: ACME });
    await seedTranscript({ meetingId: acme });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);

    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: acme, fromEventId: null }),
    );
    await waitFor(() => expect(pageTitle()).toBe('Acme onboarding'));

    expect(drawerPayload()).toEqual({ meetingId: acme, fromEventId: null });
    expect((await screen.findAllByRole('tab')).map((tab) => tab.textContent)).toEqual([
      'Report',
      'Notes',
      'Transcript',
    ]);
    expect(screen.getByRole('tab', { name: 'Report' }).getAttribute('aria-selected')).toBe('true');
    await screen.findByRole('button', { name: 'Write report' });
    expect(screen.queryByText(SPOKEN)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Transcript' }));
    await screen.findByText(SPOKEN);

    fireEvent.click(screen.getByRole('button', { name: 'Open the meeting page' }));

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendarMeeting', meetingId: acme });
    expect(useAppStore.getState().meetingsView).toEqual({
      kind: 'meeting',
      meetingId: acme,
    });
  });

  it('counts the notes on their tab and moves between tabs with the arrow keys', async () => {
    const acme = await meetingOf({ event: ACME });
    await useAppStore.getState().addMeetingNote({
      workspaceId: useAppStore.getState().currentWorkspaceId ?? nextWorkspaceId(),
      meetingId: acme,
      text: 'Ask Teo about payments-api',
      now: NOW,
    });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);
    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: acme, fromEventId: null }),
    );

    const notes = await screen.findByRole('tab', { name: /^Notes/ });
    expect(notes.textContent).toBe('Notes1');
    act(() => notes.focus());
    fireEvent.click(notes);
    await screen.findByText('Ask Teo about payments-api');

    fireEvent.keyDown(notes, { key: 'ArrowRight' });

    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Transcript' }).getAttribute('aria-selected')).toBe(
        'true',
      ),
    );
  });

  it('keeps what you typed in a report question while you read the transcript', async () => {
    const acme = await meetingOf({ event: ACME });
    await seedTranscript({ meetingId: acme });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);
    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: acme, fromEventId: null }),
    );
    const field = await screen.findByRole('textbox', { name: 'What should the report cover?' });
    fireEvent.change(field, { target: { value: 'Northwind risks' } });

    fireEvent.click(screen.getByRole('tab', { name: 'Transcript' }));
    await screen.findByText(SPOKEN);
    fireEvent.click(screen.getByRole('tab', { name: 'Report' }));

    expect(screen.getByRole('textbox', { name: 'What should the report cover?' })).toHaveProperty(
      'value',
      'Northwind risks',
    );
  });

  it('drops a late load for a meeting the drawer no longer shows', async () => {
    const acme = await meetingOf({ event: ACME });
    const northwind = await meetingOf({ event: NORTHWIND });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    const shown: Array<string | null> = [];
    const unsubscribe = useAppStore.subscribe(() => shown.push(pageTitle()));

    const first = useAppStore.getState().openMeetingDrawer({ meetingId: acme, fromEventId: null });
    const second = useAppStore
      .getState()
      .openMeetingDrawer({ meetingId: northwind, fromEventId: null });
    await Promise.all([first, second]);
    unsubscribe();

    expect(pageTitle()).toBe('Northwind kickoff');
    expect(shown).not.toContain('Acme onboarding');
    expect(drawerPayload()?.meetingId).toBe(northwind);
  });

  it('offers Back to event when it was opened from the event drawer', async () => {
    const acme = await meetingOf({ event: ACME });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);

    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: acme, fromEventId: ACME.id }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /Back to event/ }));

    const drawer = useAppStore.getState().drawer;
    expect(drawer?.kind === 'calendar-event' ? drawer.payload.eventId : null).toBe(ACME.id);
  });

  it('keeps the transcript text on screen after Stop, sent for the meeting it shows', async () => {
    const acme = await meetingOf({ event: ACME });
    await seedTranscript({ meetingId: acme });
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {
        metadata: {
          currentWindow: { label: 'main' },
          currentWebview: { label: 'main', windowLabel: 'main' },
        },
      },
    });
    stub({ recorder: snapshotOf({ state: 'recording', meetingKey: acme }) });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(
      <>
        <ChipRecorderFeed />
        <DrawerHost slot="detail" />
      </>,
    );

    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: acme, fromEventId: null }),
    );
    fireEvent.click(await screen.findByRole('tab', { name: 'Transcript' }));
    await screen.findByText(SPOKEN);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
    await act(async () => undefined);

    expect(
      storySpies.tauriInvoke.mock.calls
        .filter((call) => call[0] === 'calendar_chip_act')
        .map((call) => call[1]),
    ).toEqual([{ action: { kind: 'recorder', op: 'stop', meetingKey: acme } }]);
    screen.getByText(SPOKEN);
  });

  it('holds Copy, Merge and Delete in the head menu and draws no actions row after the transcript', async () => {
    const northwind = await meetingOf({ event: NORTHWIND });
    const acme = await meetingOf({ event: ACME });
    await seedTranscript({ meetingId: northwind });
    await seedTranscript({ meetingId: acme });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    const { container } = render(<DrawerHost slot="detail" />);

    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: northwind, fromEventId: null }),
    );
    const head = container.querySelector<HTMLElement>('[data-drawer-header]');
    const trigger = await screen.findByRole('button', { name: 'Meeting actions' });

    expect(head?.contains(trigger)).toBe(true);
    expect(container.querySelector('[data-meeting-actions]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Merge into another meeting' })).toBeNull();
    fireEvent.click(trigger);
    screen.getByRole('menuitem', { name: 'Copy meeting' });
    screen.getByRole('menuitem', { name: 'Merge into another meeting' });
    screen.getByRole('menuitem', { name: 'Delete transcript' });
  });

  it('deletes the transcript of the meeting it shows and brings it back on Undo', async () => {
    const northwind = await meetingOf({ event: NORTHWIND });
    await seedTranscript({ meetingId: northwind });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);

    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: northwind, fromEventId: null }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete transcript' }));

    await waitFor(() => expect(useAppStore.getState().meetingPage?.status).toBe('deleted'));
    expect(await readMeeting({ db: storySqlite(), meetingId: northwind })).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(pageTitle()).toBe('Northwind kickoff'));
    expect(await readMeeting({ db: storySqlite(), meetingId: northwind })).not.toBeNull();
    fireEvent.click(await screen.findByRole('tab', { name: 'Transcript' }));
    await screen.findByText(SPOKEN);
  });
});

describe('the meeting drawer after a delete', () => {
  it('shows the meetings in the notes drawer and stays on the calendar', async () => {
    const northwind = await meetingOf({ event: NORTHWIND });
    await seedTranscript({ meetingId: northwind });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);
    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: northwind, fromEventId: null }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete transcript' }));
    await waitFor(() => expect(useAppStore.getState().meetingPage?.status).toBe('deleted'));

    fireEvent.click(await screen.findByRole('button', { name: 'Show meetings' }));

    expect(useAppStore.getState().drawer).toMatchObject({
      kind: 'calendar-notes',
      payload: { tab: 'meetings' },
    });
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendar' });
  });
});

describe('Open meeting on the Now chip', () => {
  it('lands on the calendar with the meeting drawer open, like the call chip', async () => {
    const acme = await meetingOf({ event: ACME });
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {
        invoke: async () => [],
        metadata: {
          currentWindow: { label: 'main' },
          currentWebview: { label: 'main', windowLabel: 'main' },
        },
      },
    });
    stub({ recorder: snapshotOf({ state: 'recording', meetingKey: acme }) });
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(
      <>
        <ChipRecorderFeed />
        <NowChip onOpenScript={vi.fn()} />
        <DrawerHost slot="detail" />
      </>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Transcribing/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Open Acme onboarding/ }));

    await waitFor(() => expect(drawerPayload()).not.toBeNull());
    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendar' });
    expect(drawerPayload()).toEqual({ meetingId: acme, fromEventId: null });
  });
});

describe('Open meeting on the call chip', () => {
  it('lands on the calendar with the meeting drawer open on the transcript', async () => {
    const acme = await meetingOf({ event: ACME });
    render(<DrawerHost slot="detail" />);

    await act(() => openChipMeeting({ meetingKey: acme }));

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'calendar' });
    expect(drawerPayload()).toEqual({ meetingId: acme, fromEventId: null });
    await waitFor(() => expect(pageTitle()).toBe('Acme onboarding'));
  });
});
