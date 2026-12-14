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
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type MeetingRecorderSnapshot,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { NowNext } from '../calendar/components/CalendarPage/NowNext';
import { useCallChipRecorderStore } from '../calendar/chip/callChipRecorderStore';
import { useCallChipStore } from '../calendar/chip/callChipStore';
import type { NowNextLine } from '../calendar/nowNextOf';
import { EventTranscript } from './EventTranscript';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const MINUTE_MS = 60_000;
const LINK = 'https://meet.google.com/xyz-abcd-efg';

type EventParams = {
  readonly id: string;
  readonly from: number;
  readonly minutes: number;
};

const eventOf = ({ id, from, minutes }: EventParams): CalendarEvent => ({
  id,
  sourceId: SOURCE_ID,
  calendarId: 'team',
  uid: `${id}@northwind`,
  title: 'Harborline weekly sync',
  start: NOW + from * MINUTE_MS,
  end: NOW + (from + minutes) * MINUTE_MS,
  isAllDay: false,
  location: null,
  callLink: LINK,
  isCallLinkTrusted: true,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
});

const LIVE = eventOf({ id: 'live-sync', from: -10, minutes: 30 });
const ENDED = eventOf({ id: 'ended-sync', from: -90, minutes: 30 });

const snapshotOf = (meetingKey: string | null): MeetingRecorderSnapshot => ({
  state: 'recording',
  revision: 3,
  meetingKey,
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
});

const DONE_LINE: NowNextLine = {
  kind: 'done',
  lead: '',
  title: 'Nothing else today',
  facts: '',
  join: null,
  transcribe: null,
};

const LIVE_LINE: NowNextLine = {
  kind: 'live',
  lead: 'Now',
  title: 'Harborline weekly sync',
  facts: '',
  join: { id: LIVE.id, title: LIVE.title, isFilled: true },
  transcribe: { id: LIVE.id },
};

let useAppStore: StoryStore;

const recordElsewhere = async ({ event }: { readonly event: CalendarEvent }): Promise<void> => {
  const opened = await useAppStore.getState().ensureEventMeeting({ event, now: NOW });
  if (!opened.isOk) {
    throw new Error('the meeting was not stored');
  }
  act(() => {
    useCallChipRecorderStore.setState({
      snapshot: snapshotOf(opened.value.id),
      receivedAt: Date.now(),
    });
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useCallChipRecorderStore.setState({ snapshot: null, receivedAt: 0, model: null });
  useCallChipStore.setState({ state: { kind: 'hidden' } });
  const db = await openStorySqlite();
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  await db.execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
  useAppStore.setState({
    calendarSources: [
      { id: SOURCE_ID, kind: 'ics', label: 'Northwind team', host: null, createdAt: 1 },
    ],
  });
  stubStoryInvoke({
    calendar_list_events: { items: [LIVE, ENDED], failedSources: [] },
    meeting_recorder_start: snapshotOf(null),
    open_url: null,
  });
});

afterEach(() => {
  cleanup();
});

describe('the transcript door of an event', () => {
  it('shows the clock and Stop for a meeting started from another window', async () => {
    await recordElsewhere({ event: LIVE });
    render(<EventTranscript event={LIVE} size="sm" isPrimary={false} canStart />);

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Transcribing');
    screen.getByRole('button', { name: 'Stop' });
    expect(screen.queryByRole('button', { name: 'Start transcribing' })).toBeNull();
  });

  it('keeps the clock and Stop after the event ended while the recorder runs', async () => {
    await recordElsewhere({ event: ENDED });
    render(<EventTranscript event={ENDED} size="sm" isPrimary={false} canStart={false} />);

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Transcribing');
    screen.getByRole('button', { name: 'Stop' });
  });

  it('offers nothing for an ended event with no recorder', async () => {
    const { container } = render(
      <EventTranscript event={ENDED} size="sm" isPrimary={false} canStart={false} />,
    );
    await act(async () => undefined);

    expect(container.textContent).toBe('');
  });

  it('keeps the live controls in the Now bar after the meeting ended', async () => {
    await recordElsewhere({ event: ENDED });
    render(<NowNext line={DONE_LINE} events={[ENDED]} />);

    const bar = screen.getByRole('group', { name: 'Now and next' });
    await within(bar).findByRole('button', { name: 'Stop' });
    expect(within(bar).queryByRole('button', { name: 'Start transcribing' })).toBeNull();
  });

  it('fills Join call before the join and Start transcribing once joined', async () => {
    render(<NowNext line={LIVE_LINE} events={[LIVE]} />);
    const join = screen.getByRole('button', { name: /^Join/ });
    const start = await screen.findByRole('button', { name: 'Start transcribing' });

    expect(join.getAttribute('data-variant')).toBe('primary');
    expect(start.getAttribute('data-variant')).toBe('secondary');

    act(() => {
      useCallChipStore.setState({
        state: {
          kind: 'in-call',
          joinedAt: NOW,
          call: {
            id: LIVE.id,
            title: LIVE.title,
            start: LIVE.start,
            end: LIVE.end,
            key: { sourceId: SOURCE_ID, eventUid: LIVE.uid, occurrenceDate: LIVE.start },
            link: LINK,
            isLinkTrusted: true,
            people: [],
          },
        },
      });
    });

    expect(screen.getByRole('button', { name: /^Join/ }).getAttribute('data-variant')).toBe(
      'secondary',
    );
    expect(
      screen.getByRole('button', { name: 'Start transcribing' }).getAttribute('data-variant'),
    ).toBe('primary');
  });
});
