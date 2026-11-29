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
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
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
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { DAY_MS } from '../retentionOf';
import { MeetingsHost } from './MeetingsHost';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const ANSWER = 'The team agreed to ship notify-relay on Friday.';

const envelopeOf = ({ text }: { text: string }): string =>
  JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: text });

const SYNC: CalendarEvent = {
  id: `${SOURCE_ID}:sync@northwind:${NOW - 2 * DAY_MS}`,
  sourceId: SOURCE_ID,
  calendarId: 'team',
  uid: 'sync@northwind',
  title: 'Harborline weekly sync',
  start: NOW - 2 * DAY_MS,
  end: NOW - 2 * DAY_MS + 3_600_000,
  isAllDay: false,
  location: null,
  callLink: null,
  isCallLinkTrusted: false,
  attendees: [],
  status: 'confirmed',
  isBusyOnly: false,
};

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const openedAskPage = async ({ canAskRead }: { canAskRead: boolean }): Promise<MeetingId> => {
  const opened = await useAppStore.getState().viewMeetingOfEvent({ event: SYNC, now: NOW });
  if (!opened.isOk) {
    throw new Error('the meeting did not open');
  }
  const meetingId = opened.value.id;
  const db = storySqlite();
  const endedAt = NOW - 2 * DAY_MS;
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
  await useAppStore.getState().setMeetingCanAskRead({ meetingId, canAskRead, now: NOW });
  await useAppStore.getState().viewMeeting({ meetingId, now: NOW });
  return meetingId;
};

const typeQuestion = async ({ text }: { text: string }): Promise<void> => {
  fireEvent.change(await screen.findByRole('textbox', { name: 'Your question' }), {
    target: { value: text },
  });
};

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
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
  useAppStore.setState({ currentWorkspaceId: workspaceId, ...connectedAnthropicState() });
});

afterEach(() => {
  cleanup();
});

describe('the Ask box on a meeting page', () => {
  it('says Ask is off and turns it on from the box', async () => {
    const meetingId = await openedAskPage({ canAskRead: false });
    render(<MeetingsHost />);

    expect(await screen.findByText(/Ask is off for this meeting/)).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Your question' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Allow Ask to read this' }));

    await waitFor(async () => {
      expect((await readMeeting({ db: storySqlite(), meetingId }))?.canAskRead).toBe(true);
    });
    expect(await screen.findByRole('textbox', { name: 'Your question' })).toBeTruthy();
  });

  it('asks, shows Asking while it runs and then the answer', async () => {
    await openedAskPage({ canAskRead: true });
    const gate: { release: (() => void) | null } = { release: null };
    stubStoryInvoke({
      meeting_report_run: () =>
        new Promise((resolve) => {
          gate.release = () =>
            resolve({
              stdout: envelopeOf({ text: ANSWER }),
              stderr: '',
              exitCode: 0,
              isTimedOut: false,
              isHistoryOff: true,
            });
        }),
    });
    render(<MeetingsHost />);
    await typeQuestion({ text: 'What did we decide?' });

    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(await screen.findByRole('button', { name: 'Asking' })).toBeTruthy();
    await waitFor(() => expect(gate.release).not.toBeNull());
    gate.release?.();
    const answer = await screen.findByRole('group', { name: 'Answer' });
    expect(answer.textContent).toContain(ANSWER);
    expect(answer.textContent).toContain('What did we decide?');
  });

  it('shows why it failed, keeps the question and answers on Retry', async () => {
    await openedAskPage({ canAskRead: true });
    stubStoryInvoke({
      meeting_report_run: () => ({
        stdout: '',
        stderr: 'provider is busy',
        exitCode: 1,
        isTimedOut: false,
        isHistoryOff: true,
      }),
    });
    render(<MeetingsHost />);
    await typeQuestion({ text: 'Who owns the cutover?' });

    fireEvent.click(screen.getByRole('button', { name: 'Ask' }));

    expect(await screen.findByText(/Ask failed: .*provider is busy/)).toBeTruthy();
    expect(
      (screen.getByRole('textbox', { name: 'Your question' }) as HTMLTextAreaElement).value,
    ).toBe('Who owns the cutover?');
    stubStoryInvoke({
      meeting_report_run: () => ({
        stdout: envelopeOf({ text: ANSWER }),
        stderr: '',
        exitCode: 0,
        isTimedOut: false,
        isHistoryOff: true,
      }),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    const answer = await screen.findByRole('group', { name: 'Answer' });
    expect(answer.textContent).toContain(ANSWER);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});
