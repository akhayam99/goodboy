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
import { insertWorkspace } from '@goodboy/db';
import { ensureMeeting, listMeetingSpeakers, readMeeting } from '@goodboy/db/meetings';
import { brandId, type Meeting, type MeetingId } from '@goodboy/types';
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
import { formatClock } from '../../../shared/utils/time/formatClock';
import { useMergeUndoStore } from '../merge/mergeUndoStore';
import type { MergeOutcome } from '../merge/mergeOutcome';
import { runUndoMerge } from '../merge/runUndoMerge';
import { DrawerHost } from '../../../app/components/DrawerHost';
import { MeetingMerge } from './MeetingMerge';

const EARLIER = brandId<MeetingId>({ value: 'm-earlier' });
const LATER = brandId<MeetingId>({ value: 'm-later' });
const DAY = new Date(2026, 11, 10).getTime();
const AT = (hour: number, minute: number): number => DAY + (hour * 60 + minute) * 60_000;

const RECEIPT = {
  fromMeetingId: LATER,
  toMeetingId: EARLIER,
  moved: [{ captureId: 'cap-later', shiftMs: 2_100_000 }],
  targetCaptureIds: ['cap-earlier'],
  targetShiftMs: 0,
  remapped: [{ fromKey: '1', toKey: '1b' }],
  keptKeys: [],
};

const callOf = (id: MeetingId, uid: string, start: number, end: number): Meeting => ({
  id,
  sourceId: null,
  eventUid: uid,
  occurrenceDate: start,
  titleSnapshot: `Discord call, ${formatClock({ at: start })}`,
  startAt: start,
  endAt: end,
  createdAt: 1,
  updatedAt: 1,
});

let useAppStore: StoryStore;

const moveCalls = (command: string): number =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command).length;

const stubRecorder = ({ isRefused }: { readonly isRefused: boolean }): void => {
  stubStoryInvoke({
    meeting_recorder_move_captures: async () => {
      if (isRefused) {
        throw new Error('capture_live');
      }
      await storySqlite().execute(
        "UPDATE meeting_captures SET meeting_id = 'm-earlier' WHERE id = 'cap-later'",
      );
      return RECEIPT;
    },
    meeting_recorder_undo_move: async () => {
      await storySqlite().execute(
        "UPDATE meeting_captures SET meeting_id = 'm-later' WHERE id = 'cap-later'",
      );
      return null;
    },
  });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useMergeUndoStore.setState({ outcome: null, dismissedIds: [] });
  const db = await openStorySqlite();
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  await ensureMeeting({ db, meeting: callOf(EARLIER, 'adhoc:discord:1:1', AT(9, 5), AT(9, 20)) });
  await ensureMeeting({ db, meeting: callOf(LATER, 'adhoc:discord:2:2', AT(9, 40), AT(9, 55)) });
  for (const [capture, meeting, start] of [
    ['cap-earlier', EARLIER, AT(9, 5)],
    ['cap-later', LATER, AT(9, 40)],
  ] as const) {
    await db.execute(
      `INSERT INTO meeting_captures (id, meeting_id, state, started_at, ended_at, created_at, updated_at)
       VALUES (?, ?, 'stopped', ?, ?, 1, 1)`,
      [capture, meeting, start, start + 900_000],
    );
    await db.execute(
      `INSERT INTO meeting_segments (id, capture_id, seq, channel, start_ms, end_ms, text, speaker_key, created_at, updated_at)
       VALUES (?, ?, 0, 'call', 0, 1000, 'Ship notify-relay on Friday', '1', 1, 1)`,
      [`seg-${capture}`, capture],
    );
  }
  await db.execute(
    `INSERT INTO meeting_speakers (id, meeting_id, speaker_key, name, created_at, updated_at)
     VALUES ('sp-earlier', ?, '1', 'Maya', 1, 1), ('sp-later', ?, '1', 'Jonas', 1, 1)`,
    [EARLIER, LATER],
  );
  stubRecorder({ isRefused: false });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

const speakerNames = async (meetingId: MeetingId): Promise<ReadonlyArray<string>> =>
  (await listMeetingSpeakers({ db: storySqlite(), meetingId })).map(
    (speaker) => `${speaker.speakerKey}=${speaker.name}`,
  );

describe('merging the same call back together', () => {
  it('offers the merge on the newer call and joins it to the earlier one', async () => {
    render(<MeetingMerge meetingId={LATER} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(useMergeUndoStore.getState().outcome).not.toBeNull());
    cleanup();
    render(<MeetingMerge meetingId={EARLIER} />);

    await screen.findByText(/^Merged with the call of/);
    expect(moveCalls('meeting_recorder_move_captures')).toBe(1);
    expect(await readMeeting({ db: storySqlite(), meetingId: LATER })).toBeNull();
    const joined = await readMeeting({ db: storySqlite(), meetingId: EARLIER });
    expect([joined?.startAt, joined?.endAt]).toEqual([AT(9, 5), AT(9, 55)]);
    expect(await speakerNames(EARLIER)).toEqual(['1=Maya', '1b=Jonas']);
  });

  it('names the earlier call in the question', async () => {
    render(<MeetingMerge meetingId={LATER} />);

    await screen.findByText(`Same call as ${formatClock({ at: AT(9, 5) })}?`);
  });

  it('undoes the merge: the call, its speakers and both time ranges come back', async () => {
    render(<MeetingMerge meetingId={LATER} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(useMergeUndoStore.getState().outcome).not.toBeNull());
    cleanup();
    render(<MeetingMerge meetingId={EARLIER} />);

    const undo = await screen.findByRole('button', { name: 'Undo' });
    await act(async () => {
      fireEvent.click(undo);
    });

    await waitFor(async () =>
      expect((await readMeeting({ db: storySqlite(), meetingId: LATER }))?.endAt).toBe(AT(9, 55)),
    );
    expect(moveCalls('meeting_recorder_undo_move')).toBe(1);
    expect(await speakerNames(LATER)).toEqual(['1=Jonas']);
    expect(await speakerNames(EARLIER)).toEqual(['1=Maya']);
    const earlier = await readMeeting({ db: storySqlite(), meetingId: EARLIER });
    expect([earlier?.startAt, earlier?.endAt]).toEqual([AT(9, 5), AT(9, 20)]);
    expect(useMergeUndoStore.getState().outcome).toBeNull();
  });

  it('carries the notes and todos of the joined call to the earlier one and back on undo', async () => {
    const workspaceId = useAppStore.getState().currentWorkspaceId;
    for (const [id, kind] of [
      ['n1', 'note'],
      ['t1', 'todo'],
    ] as const) {
      await storySqlite().execute(
        `INSERT INTO reminders (id, workspace_id, text, trigger_kind, kind, body, meeting_id, created_at, updated_at)
         VALUES (?, ?, 'Send notify-relay summary', 'none', ?, '', ?, 1, 1)`,
        [id, workspaceId, kind, LATER],
      );
    }
    const linked = () =>
      storySqlite().select<{ readonly id: string; readonly meeting_id: string | null }>(
        'SELECT id, meeting_id FROM reminders ORDER BY id',
      );
    render(<MeetingMerge meetingId={LATER} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(useMergeUndoStore.getState().outcome).not.toBeNull());

    expect(await readMeeting({ db: storySqlite(), meetingId: LATER })).toBeNull();
    expect(await linked()).toEqual([
      { id: 'n1', meeting_id: EARLIER },
      { id: 't1', meeting_id: EARLIER },
    ]);

    cleanup();
    render(<MeetingMerge meetingId={EARLIER} />);
    const undoButton = await screen.findByRole('button', { name: 'Undo' });
    await act(async () => {
      fireEvent.click(undoButton);
    });

    await waitFor(async () =>
      expect(await linked()).toEqual([
        { id: 'n1', meeting_id: LATER },
        { id: 't1', meeting_id: LATER },
      ]),
    );
  });

  it('puts the target back as it was when the span cannot be written', async () => {
    await storySqlite().execute(
      `CREATE TRIGGER fail_span BEFORE UPDATE ON meetings
       BEGIN SELECT RAISE(ABORT, 'span refused'); END`,
    );
    render(<MeetingMerge meetingId={LATER} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));

    await waitFor(() => expect(moveCalls('meeting_recorder_undo_move')).toBe(1));
    expect(await speakerNames(EARLIER)).toEqual(['1=Maya']);
    expect(await readMeeting({ db: storySqlite(), meetingId: LATER })).not.toBeNull();
    expect(useMergeUndoStore.getState().outcome).toBeNull();
  });

  it('finishes the remaining undo steps on a retry without undoing the move twice', async () => {
    render(<MeetingMerge meetingId={LATER} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(useMergeUndoStore.getState().outcome).not.toBeNull());
    await storySqlite().execute(
      `CREATE TRIGGER fail_span BEFORE UPDATE ON meetings
       BEGIN SELECT RAISE(ABORT, 'span refused'); END`,
    );
    cleanup();
    render(<MeetingMerge meetingId={EARLIER} />);
    const undoButton = await screen.findByRole('button', { name: 'Undo' });
    await act(async () => {
      fireEvent.click(undoButton);
    });
    await waitFor(() => expect(moveCalls('meeting_recorder_undo_move')).toBe(1));
    expect(useMergeUndoStore.getState().outcome).not.toBeNull();
    await storySqlite().execute('DROP TRIGGER fail_span');

    const retryButton = await screen.findByRole('button', { name: 'Undo' });
    await act(async () => {
      fireEvent.click(retryButton);
    });

    await waitFor(() => expect(useMergeUndoStore.getState().outcome).toBeNull());
    expect(moveCalls('meeting_recorder_undo_move')).toBe(1);
    const earlier = await readMeeting({ db: storySqlite(), meetingId: EARLIER });
    expect([earlier?.startAt, earlier?.endAt]).toEqual([AT(9, 5), AT(9, 20)]);
  });

  it('changes nothing when the recorder refuses the move', async () => {
    stubRecorder({ isRefused: true });
    render(<MeetingMerge meetingId={LATER} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));

    await waitFor(() => expect(moveCalls('meeting_recorder_move_captures')).toBe(1));
    expect(await readMeeting({ db: storySqlite(), meetingId: LATER })).not.toBeNull();
    expect(await speakerNames(EARLIER)).toEqual(['1=Maya']);
    expect(useMergeUndoStore.getState().outcome).toBeNull();
    expect(screen.queryByText(/^Merged with the call of/)).toBeNull();
  });

  it('keeps the calls separate and asks no more on that call', async () => {
    render(<MeetingMerge meetingId={LATER} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Keep separate' }));

    expect(screen.queryByRole('button', { name: 'Merge' })).toBeNull();
    expect(moveCalls('meeting_recorder_move_captures')).toBe(0);
  });

  it('offers a manual merge into any other heard meeting', async () => {
    useAppStore.getState().navigate({ studio: { kind: 'calendar' } });
    render(<DrawerHost slot="detail" />);
    await act(() =>
      useAppStore.getState().openMeetingDrawer({ meetingId: EARLIER, fromEventId: null }),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Meeting actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Merge into another meeting' }));
    const item = await screen.findByRole('menuitemradio', {
      name: new RegExp(`Discord call, ${formatClock({ at: AT(9, 40) })}`),
    });
    await act(async () => {
      fireEvent.click(item);
    });

    await waitFor(() => expect(moveCalls('meeting_recorder_move_captures')).toBe(1));
  });
});

describe('an undo that finishes after a newer merge', () => {
  const outcomeOf = ({ later }: { readonly later: Meeting }): MergeOutcome => ({
    receipt: RECEIPT,
    source: later,
    target: callOf(EARLIER, 'adhoc:discord:1:1', AT(9, 5), AT(9, 20)),
    sourceSpeakers: [],
    addedSpeakerKeys: [],
    movedReminderIds: [],
    isSourceRemoved: false,
    isMoveUndone: false,
  });

  it('keeps the newer receipt and stays where it is', async () => {
    const older = outcomeOf({ later: callOf(LATER, 'adhoc:discord:2:2', AT(9, 40), AT(9, 55)) });
    const newer = outcomeOf({ later: callOf(LATER, 'adhoc:discord:3:3', AT(10, 0), AT(10, 10)) });
    const openDrawer = vi.fn();
    useAppStore.setState({ openDrawer });
    useMergeUndoStore.setState({ outcome: older });
    stubStoryInvoke({
      meeting_recorder_undo_move: async () => {
        useMergeUndoStore.setState({ outcome: newer });
        return null;
      },
    });

    await runUndoMerge();

    expect(useMergeUndoStore.getState().outcome).toBe(newer);
    expect(openDrawer).not.toHaveBeenCalled();
  });

  it('clears the receipt and opens the call when it is still the stored one', async () => {
    const only = outcomeOf({ later: callOf(LATER, 'adhoc:discord:2:2', AT(9, 40), AT(9, 55)) });
    const openDrawer = vi.fn();
    useAppStore.setState({ openDrawer });
    useMergeUndoStore.setState({ outcome: only });

    await runUndoMerge();

    expect(useMergeUndoStore.getState().outcome).toBeNull();
    expect(openDrawer).toHaveBeenCalledTimes(1);
  });
});
