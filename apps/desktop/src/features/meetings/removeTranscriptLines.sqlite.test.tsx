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
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { readMeetingTranscript } from '@goodboy/db/meetings';
import {
  brandId,
  type CalendarEvent,
  type CalendarSourceId,
  type MeetingId,
  type MeetingLineRemoval,
  type MeetingRemovedLine,
  type MeetingRemovedLines,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { ObjectMenuProvider } from '../actions/components/ObjectMenuProvider';
import { meetingMarkdownOf } from './meetingMarkdownOf';
import { MeetingsHost } from './components/MeetingsHost';

const SOURCE_ID = brandId<CalendarSourceId>({ value: 'src-northwind' });
const NOW = Date.now();
const START = NOW - 86_400_000;
const ON_TOPIC = 'Ship notify-relay on Friday';
const OFF_TOPIC = 'Did you see the match last night';
const ALONE = 'Agreed, payments-api waits';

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

type MeetingParams = {
  readonly meetingId: MeetingId;
};

type OpenParams = {
  readonly isLive: boolean;
};

type RemoveArgs = {
  readonly request: { readonly meetingId: string; readonly lineIds: ReadonlyArray<string> };
};

type RestoreArgs = {
  readonly removed: MeetingRemovedLines;
};

let useAppStore: StoryStore;

const stubRecorder = (): void => {
  stubStoryInvoke({
    meeting_recorder_remove_lines: async ({ request }: RemoveArgs): Promise<MeetingLineRemoval> => {
      const db = storySqlite();
      const { meetingId, lineIds } = request;
      const marks = lineIds.map(() => '?').join(', ');
      const live = await db.select(
        `SELECT 1 FROM meeting_captures WHERE meeting_id = ? AND state = 'recording'`,
        [meetingId],
      );
      if (live.length > 0) {
        return { status: 'busy' };
      }
      const lines = await db.select<MeetingRemovedLine>(
        `SELECT s.id, s.capture_id AS captureId, s.seq, s.channel, s.start_ms AS startMs,
                s.end_ms AS endMs, s.text, s.confidence, s.speaker_key AS speakerKey,
                s.created_at AS createdAt, s.updated_at AS updatedAt
         FROM meeting_segments s JOIN meeting_captures c ON c.id = s.capture_id
         WHERE c.meeting_id = ? AND s.id IN (${marks})`,
        [meetingId, ...lineIds],
      );
      if (lines.length === 0) {
        return { status: 'missing' };
      }
      await db.execute(`DELETE FROM meeting_segments WHERE id IN (${marks})`, lineIds);
      return {
        status: 'removed',
        removed: { meetingId, lines, firstStartedAt: START, purgeMark: null },
      };
    },
    meeting_recorder_restore_lines: async ({ removed }: RestoreArgs): Promise<boolean> => {
      for (const line of removed.lines) {
        await storySqlite().execute(
          `INSERT INTO meeting_segments
             (id, capture_id, seq, channel, start_ms, end_ms, text, confidence, speaker_key,
              created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            line.id,
            line.captureId,
            line.seq,
            line.channel,
            line.startMs,
            line.endMs,
            line.text,
            line.confidence,
            line.speakerKey,
            line.createdAt,
            line.updatedAt,
          ],
        );
      }
      return true;
    },
  });
};

const seedLines = async ({ meetingId }: MeetingParams): Promise<void> => {
  const db = storySqlite();
  await db.execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
     VALUES ('cap-1', ?, 'stopped', ?, ?, 1, 1)`,
    [meetingId, START, START + 60_000],
  );
  await db.execute(
    `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
     VALUES ('seg-1', 'cap-1', 1, 'call', 0, 5000, ?, 'A', 1, 1),
            ('seg-2', 'cap-1', 2, 'call', 5000, 9000, ?, 'A', 1, 1),
            ('seg-3', 'cap-1', 3, 'call', 9000, 12000, ?, 'B', 1, 1)`,
    [ON_TOPIC, OFF_TOPIC, ALONE],
  );
  await db.execute(
    `INSERT INTO meeting_speakers (id, meeting_id, speaker_key, name, created_at, updated_at)
     VALUES ('spk-a', ?, 'A', 'Ada Acme', 1, 1)`,
    [meetingId],
  );
};

const openTranscript = async ({ isLive }: OpenParams = { isLive: false }): Promise<MeetingId> => {
  const opened = await useAppStore.getState().viewMeetingOfEvent({ event: EVENT, now: NOW });
  if (!opened.isOk) {
    throw new Error('the meeting did not open');
  }
  const meetingId = opened.value.id;
  await seedLines({ meetingId });
  if (isLive) {
    await storySqlite().execute(
      `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
       VALUES ('cap-2', ?, 'recording', ?, NULL, 1, 1)`,
      [meetingId, START + 120_000],
    );
  }
  await useAppStore.getState().viewMeeting({ meetingId });
  render(
    <ObjectMenuProvider>
      <MeetingsHost />
    </ObjectMenuProvider>,
  );
  await screen.findByText(ON_TOPIC);
  return meetingId;
};

const textsOf = async ({ meetingId }: MeetingParams): Promise<ReadonlyArray<string>> =>
  (await readMeetingTranscript({ db: storySqlite(), meetingId })).map((line) => line.text);

const lineOf = (text: string): HTMLElement => {
  const line = screen.getByText(text).closest('li');
  if (line === null) {
    throw new Error(`no line says ${text}`);
  }
  return line;
};

const pressRemove = async (text: string): Promise<void> => {
  fireEvent.click(within(lineOf(text)).getByRole('button', { name: 'Remove line' }));
  await waitFor(() => expect(screen.queryByText(text)).toBeNull());
};

const noticesOf = (): ReadonlyArray<string> =>
  useAppStore.getState().undoNotices.map((notice) => notice.toast.message);

const errorsOf = (): ReadonlyArray<string> =>
  useAppStore
    .getState()
    .notifications.filter((notification) => notification.kind === 'error')
    .map((notification) => notification.title);

const undo = async (id?: string): Promise<void> => {
  await act(async () => {
    await useAppStore.getState().undoLastOperation(id === undefined ? {} : { id });
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubRecorder();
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

describe('taking a line out of a saved transcript', () => {
  it('removes the line at once from its own button and says Line removed with Undo', async () => {
    const meetingId = await openTranscript();

    await pressRemove(OFF_TOPIC);

    expect(await textsOf({ meetingId })).toEqual([ON_TOPIC, ALONE]);
    expect(noticesOf()).toEqual(['Line removed']);
    expect(useAppStore.getState().undoNotices[0]?.toast.action?.label).toBe('Undo');
    screen.getByText(ON_TOPIC);
  });

  it('puts the line back in its place under its voice name on Undo', async () => {
    const meetingId = await openTranscript();
    await pressRemove(OFF_TOPIC);

    await undo();

    expect(await textsOf({ meetingId })).toEqual([ON_TOPIC, OFF_TOPIC, ALONE]);
    const turn = (await screen.findByText(OFF_TOPIC)).closest('[data-transcript-turn]');
    expect(turn?.textContent).toContain('Ada Acme');
    expect(turn?.textContent).toContain(ON_TOPIC);
  });

  it('gives each removal its own Undo', async () => {
    const meetingId = await openTranscript();
    await pressRemove(OFF_TOPIC);
    await pressRemove(ALONE);
    const [first] = useAppStore.getState().undoStack;

    await undo(first?.id);

    expect(await textsOf({ meetingId })).toEqual([ON_TOPIC, OFF_TOPIC]);
    expect(useAppStore.getState().undoStack).toHaveLength(1);
  });

  it('offers Remove these lines on right click of a run and removes the whole run', async () => {
    const meetingId = await openTranscript();

    fireEvent.contextMenu(lineOf(OFF_TOPIC));
    await screen.findByRole('menuitem', { name: 'Remove line' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove these lines' }));

    await waitFor(() => expect(screen.queryByText(OFF_TOPIC)).toBeNull());
    expect(await textsOf({ meetingId })).toEqual([ALONE]);
    expect(noticesOf()).toEqual(['2 lines removed']);
    await undo();
    expect(await textsOf({ meetingId })).toEqual([ON_TOPIC, OFF_TOPIC, ALONE]);
  });

  it('offers only Remove line on a line that is alone under its speaker', async () => {
    await openTranscript();

    fireEvent.contextMenu(lineOf(ALONE));

    await screen.findByRole('menuitem', { name: 'Remove line' });
    expect(screen.queryByRole('menuitem', { name: 'Remove these lines' })).toBeNull();
  });

  it('is off while the meeting is still transcribed, with the words of Delete transcript', async () => {
    const meetingId = await openTranscript({ isLive: true });

    const button = within(lineOf(OFF_TOPIC)).getByRole('button', { name: 'Remove line' });
    expect(button.hasAttribute('disabled')).toBe(true);
    fireEvent.contextMenu(lineOf(OFF_TOPIC));
    const item = await screen.findByRole('menuitem', { name: /Remove line/ });
    expect(item.getAttribute('aria-disabled')).toBe('true');
    await act(async () => {
      await useAppStore.getState().removeMeetingLines({ meetingId, lineIds: ['seg-2'] });
    });
    expect(await textsOf({ meetingId })).toHaveLength(3);
    expect(errorsOf()).toEqual(["Couldn't remove the line"]);
  });

  it('keeps the line and shows the error when the write fails', async () => {
    const meetingId = await openTranscript();
    await storySqlite().execute(
      `CREATE TRIGGER lines_stay BEFORE DELETE ON meeting_segments
       BEGIN SELECT RAISE(ABORT, 'disk is full'); END`,
    );

    fireEvent.click(within(lineOf(OFF_TOPIC)).getByRole('button', { name: 'Remove line' }));

    await waitFor(() => expect(errorsOf()).toEqual(["Couldn't remove the line"]));
    screen.getByText(OFF_TOPIC);
    expect(await textsOf({ meetingId })).toHaveLength(3);
    expect(noticesOf()).toEqual([]);
  });

  it('refreshes quietly when another window already removed the line', async () => {
    const meetingId = await openTranscript();
    await storySqlite().execute(`DELETE FROM meeting_segments WHERE id = 'seg-2'`);

    await pressRemove(OFF_TOPIC);

    expect(await textsOf({ meetingId })).toEqual([ON_TOPIC, ALONE]);
    expect(noticesOf()).toEqual([]);
    expect(errorsOf()).toEqual([]);
  });

  it('agrees in find, in Copy meeting and in the report input after a removal', async () => {
    const meetingId = await openTranscript();
    await pressRemove(ALONE);

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find in the transcript' }), {
      target: { value: 'payments-api' },
    });
    screen.getByText('No line says "payments-api".');
    const page = useAppStore.getState().meetingPage;
    if (page?.status !== 'ready') {
      throw new Error('the meeting page is not ready');
    }
    const { state, notes, lines, report } = page.detail;
    expect(lines.map((line) => line.id)).toEqual(['seg-1', 'seg-2']);
    expect(
      meetingMarkdownOf({ meeting: state.meeting, notes, lines, names: new Map(), report }),
    ).not.toContain('payments-api');
    const input = await useAppStore.getState().readMeetingReportInput({ meetingId });
    expect(JSON.stringify(input)).not.toContain('payments-api');
  });

  it('says the transcript changed and keeps the line out when Undo is refused', async () => {
    const meetingId = await openTranscript();
    await pressRemove(OFF_TOPIC);
    stubStoryInvoke({ meeting_recorder_restore_lines: false });

    await undo();

    expect(await textsOf({ meetingId })).toEqual([ON_TOPIC, ALONE]);
    expect(noticesOf()).toContain(
      'Nothing changed. The transcript changed since, so the line stays out.',
    );
  });

  it('shows a transcript with no lines once the last line goes, and Undo brings them back', async () => {
    const meetingId = await openTranscript();
    await pressRemove(OFF_TOPIC);
    await pressRemove(ALONE);

    await pressRemove(ON_TOPIC);

    await screen.findByText('No transcript yet.');
    expect(screen.queryByRole('button', { name: 'Remove line' })).toBeNull();
    expect(await textsOf({ meetingId })).toEqual([]);
    await undo();
    await screen.findByText(ON_TOPIC);
  });
});
