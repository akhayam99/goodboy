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
import { insertWorkspace } from '@goodboy/db';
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
import { modelStatusOf } from '../../../shared/speechModel/testing/modelStatusOf';
import { MeetingsHost } from './MeetingsHost';
import { ChipRecorderFeed } from '../../../app/components/ChipRecorderFeed';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const HOUR_MS = 3_600_000;
const LINK = 'https://meet.google.com/xyz-abcd-efg';

const eventOf = ({ link }: { readonly link: string | null }): CalendarEvent => ({
  id: `${SOURCE_ID}:sync@northwind:${NOW}`,
  sourceId: SOURCE_ID,
  calendarId: 'team',
  uid: 'sync@northwind',
  title: 'Harborline weekly sync',
  start: NOW + HOUR_MS,
  end: NOW + 2 * HOUR_MS,
  isAllDay: false,
  location: null,
  callLink: link,
  isCallLinkTrusted: true,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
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

const callsTo = (command: string): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).map((call) => call[1]);

let useAppStore: StoryStore;
let meetingId: MeetingId;

type MountParams = {
  readonly link: string | null;
  readonly recorder: Partial<MeetingRecorderSnapshot> | null;
  readonly isOtherMeeting?: boolean;
  readonly chipAct?: () => null;
};

const mount = async ({ link, recorder, isOtherMeeting = false, chipAct }: MountParams) => {
  const event = eventOf({ link });
  const opened = await useAppStore.getState().viewMeetingOfEvent({ event, now: NOW });
  if (!opened.isOk) {
    throw new Error('the meeting did not open');
  }
  meetingId = opened.value.id;
  useAppStore.setState({
    calendarSources: [
      { id: SOURCE_ID, kind: 'ics', label: 'Northwind team', host: null, createdAt: 1 },
    ],
  });
  stubStoryInvoke({
    meeting_recorder_state: snapshotOf({
      ...recorder,
      meetingKey: recorder === null ? null : isOtherMeeting ? 'payments-api-review' : meetingId,
    }),
    calendar_list_events: { items: [event], failedSources: [] },
    calendar_chip_act: chipAct ?? null,
    meeting_recorder_start: snapshotOf({ state: 'consenting', meetingKey: meetingId }),
    open_privacy_settings: null,
    open_url: null,
    transcribe_model_status: () => modelStatusOf({ state: 'ready' }),
    transcribe_set_language: 'auto',
  });
  render(
    <>
      <ChipRecorderFeed />
      <MeetingsHost />
    </>,
  );
  await act(async () => undefined);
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
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: {
        currentWindow: { label: 'main' },
        currentWebview: { label: 'main', windowLabel: 'main' },
      },
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

const open = async (): Promise<void> => {
  await useAppStore.getState().viewMeeting({ meetingId });
  await act(async () => undefined);
};

const barOf = async (moment: string): Promise<HTMLElement> => {
  await open();
  return waitFor(() => {
    const bar = document.querySelector<HTMLElement>(`[data-meeting-bar="${moment}"]`);
    if (bar === null) {
      throw new Error(`no ${moment} bar`);
    }
    return bar;
  });
};

describe('the live bar in the meeting head', () => {
  it('offers Join call and Start transcript before the call and starts nothing by itself', async () => {
    await mount({ link: LINK, recorder: null });
    await barOf('before');

    expect(callsTo('meeting_recorder_start')).toEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Join call' }));
    await waitFor(() => expect(callsTo('open_url')).toEqual([{ url: LINK }]));
    expect(callsTo('meeting_recorder_start')).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Start transcribing' }));
    await waitFor(() =>
      expect(callsTo('meeting_recorder_start')).toEqual([
        { meetingKey: meetingId, hasConsent: false },
      ]),
    );
  });

  it('offers only Start transcript when the event has no call link', async () => {
    await mount({ link: null, recorder: null });
    await barOf('no-link');

    screen.getByText('No call link in this event');
    expect(screen.queryByRole('button', { name: 'Join call' })).toBeNull();
    screen.getByRole('button', { name: 'Start transcribing' });
  });

  it('keeps Start transcript off while another meeting is being transcribed', async () => {
    await mount({
      link: null,
      recorder: { state: 'recording', elapsedMs: 5_000 },
      isOtherMeeting: true,
    });
    await barOf('no-link');

    expect(
      screen.getByRole('button', { name: 'Start transcribing' }).hasAttribute('disabled'),
    ).toBe(true);
    screen.getByText('Another meeting is being transcribed. Stop it first.');
  });

  it('waits for the others to be told after Start, on the call chip', async () => {
    await mount({ link: null, recorder: { state: 'consenting' } });
    await barOf('no-link');

    screen.getByText(/Tell the others first/);
    expect(
      screen.getByRole('button', { name: 'Start transcribing' }).hasAttribute('disabled'),
    ).toBe(true);
  });

  it('says why the mic is off, opens System Settings, and starts again on Retry', async () => {
    await mount({
      link: null,
      recorder: {
        state: 'failed',
        failure: {
          kind: 'permission-denied',
          message: 'Goodboy cannot hear your microphone.',
          pane: 'microphone',
        },
      },
    });
    await barOf('no-mic');

    screen.getByText('Goodboy cannot hear your microphone.');
    fireEvent.click(screen.getByRole('button', { name: 'Open System Settings' }));
    await waitFor(() => expect(callsTo('open_privacy_settings')).toEqual([{ pane: 'microphone' }]));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect(callsTo('meeting_recorder_start')).toEqual([
        { meetingKey: meetingId, hasConsent: false },
      ]),
    );
  });

  it('shows a timer with Mute mic, Pause and Stop while it runs, and sends each through the chip action', async () => {
    await mount({ link: LINK, recorder: { state: 'recording' } });
    const bar = await barOf('live');

    expect(bar.textContent).toContain('Transcribing 01:01');
    fireEvent.click(screen.getByRole('button', { name: 'Mute mic' }));
    await act(async () => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await act(async () => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'pause-me', meetingKey: meetingId } },
      { action: { kind: 'recorder', op: 'pause', meetingKey: meetingId } },
      { action: { kind: 'recorder', op: 'stop', meetingKey: meetingId } },
    ]);
  });

  it('offers Resume me while my mic is paused, and Continue while the transcript is paused', async () => {
    await mount({ link: LINK, recorder: { state: 'recording', isMicPaused: true } });
    await barOf('mic-paused');
    expect(screen.queryByRole('button', { name: 'Mute mic' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unmute mic' }));
    await act(async () => undefined);
    cleanup();

    await mount({ link: LINK, recorder: { state: 'paused', pauseCause: 'me' } });
    await barOf('paused');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'recorder', op: 'resume-me', meetingKey: meetingId } },
      { action: { kind: 'recorder', op: 'resume', meetingKey: meetingId } },
    ]);
  });

  it('pauses when I left the call and offers Keep going or Stop', async () => {
    await mount({
      link: LINK,
      recorder: { state: 'paused', pauseCause: 'left', leftAt: 1_000, leaveEndAt: 121_000 },
    });
    await barOf('left');

    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }));
    await act(async () => undefined);

    expect(callsTo('calendar_chip_act')).toEqual([
      { action: { kind: 'keep-going', meetingKey: meetingId } },
    ]);
    screen.getByRole('button', { name: 'Stop' });
  });

  it('shows no buttons while the text is saved after Stop', async () => {
    await mount({ link: LINK, recorder: { state: 'stopping' } });
    const bar = await barOf('stopping');

    expect(bar.textContent).toContain('Saving the transcript');
    expect(bar.querySelector('button')).toBeNull();
  });

  it('lets me press again when an action failed', async () => {
    await mount({
      link: LINK,
      recorder: { state: 'recording' },
      chipAct: () => {
        throw new Error('no');
      },
    });
    await barOf('live');

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await act(async () => undefined);

    expect(screen.getByRole('button', { name: 'Pause' }).hasAttribute('disabled')).toBe(false);
  });

  it('keeps Copy meeting out of the bar on a meeting with notes and no transcript', async () => {
    await mount({ link: null, recorder: null });
    await useAppStore.getState().addMeetingNote({
      workspaceId: useAppStore.getState().currentWorkspaceId ?? nextWorkspaceId(),
      meetingId,
      text: 'Ask Teo',
      now: NOW,
    });
    const bar = await barOf('no-link');

    expect(within(bar).queryByRole('button', { name: 'Copy meeting' })).toBeNull();
    screen.getByRole('button', { name: 'Start transcribing' });
  });

  it('draws no status row once the transcript is saved', async () => {
    await mount({ link: LINK, recorder: null });
    const db = storySqlite();
    await db.execute(
      `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
       VALUES (?, ?, 'stopped', ?, ?, ?, ?)`,
      ['cap-1', meetingId, 1, 600_001, 600_001, 600_001],
    );
    await db.execute(
      `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
       VALUES (?, ?, 1, 'call', 0, 600000, 'Ship notify-relay on Friday', 1, 1)`,
      ['seg-1', 'cap-1'],
    );
    await open();

    await screen.findByText(/10 min transcript/);
    expect(document.querySelector('[data-meeting-bar]')).toBeNull();
    expect(screen.queryByText(/^Saved/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy meeting' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start transcribing' })).toBeNull();
  });
});
