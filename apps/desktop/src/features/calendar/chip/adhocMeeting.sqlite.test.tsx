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
import { cleanup } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { adhocCallOf } from './adhocCallOf';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';
import type { ChipCall } from './callChipTypes';
import { ensureMeetingOfCall } from './ensureMeetingOfCall';
import { runTranscribeAction } from './runTranscribeAction';

const NOW = new Date(2026, 11, 1, 14, 5).getTime();

const HUDDLE: ChipCall = adhocCallOf({
  family: {
    family: 'slack',
    label: 'Slack',
    kind: 'app',
    phase: 'present',
    episode: 1,
    startedAtMs: NOW,
    goneAtMs: null,
    isMeasured: false,
    canEndByPresence: false,
    canFollowMute: false,
  },
});

const SYNC: ChipCall = {
  id: 'harborline-sync',
  title: 'Harborline weekly sync',
  start: NOW,
  end: NOW + 30 * 60_000,
  key: { sourceId: null, eventUid: 'harborline-sync', occurrenceDate: NOW },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

let useAppStore: StoryStore;

type CallParams = {
  readonly call: ChipCall;
  readonly isTracked: boolean;
};

const ensured = async ({ call, isTracked }: CallParams): Promise<string> => {
  const meeting = await ensureMeetingOfCall({ call, now: NOW });
  if (!meeting.isOk) {
    throw new Error('the meeting row was not made');
  }
  if (isTracked) {
    useCallChipTranscribeStore.setState({ adhocMeetingKeys: [meeting.value.id] });
  }
  return meeting.value.id;
};

const stopped = (meetingKey: string): Promise<void> =>
  runTranscribeAction({
    action: { kind: 'recorder', op: 'stop', meetingKey },
    snapshot: null,
    title: 'Slack huddle',
    now: NOW,
  });

const meetingCount = async (): Promise<number> =>
  (await storySqlite().select<{ id: string }>('SELECT id FROM meetings')).length;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  useCallChipTranscribeStore.setState({ adhocMeetingKeys: [] });
});

afterEach(cleanup);

describe('the meeting row of a call with no event', () => {
  it('is unbound, one row per episode, and gone after Cancel when no capture began', async () => {
    const id = await ensured({ call: HUDDLE, isTracked: true });
    await ensured({ call: HUDDLE, isTracked: true });
    expect(await meetingCount()).toBe(1);
    const [row] = await storySqlite().select<{ source_id: string | null; title_snapshot: string }>(
      'SELECT source_id, title_snapshot FROM meetings',
    );
    expect(row).toEqual({ source_id: null, title_snapshot: HUDDLE.title });

    await stopped(id);

    expect(await meetingCount()).toBe(0);
    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual([]);
  });

  it('stays once a capture began, so Stop keeps the transcript', async () => {
    const id = await ensured({ call: HUDDLE, isTracked: true });
    await storySqlite().execute(
      `INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
       VALUES ('cap-1', ?, 'stopped', ?, ?, ?)`,
      [id, NOW, NOW, NOW],
    );

    await stopped(id);

    expect(await meetingCount()).toBe(1);
    expect(useCallChipTranscribeStore.getState().adhocMeetingKeys).toEqual([]);
  });

  it('writes the real end of the call when the capture stops, not an estimate', async () => {
    const id = await ensured({ call: HUDDLE, isTracked: true });
    const [opened] = await storySqlite().select<{ end_at: number }>('SELECT end_at FROM meetings');
    expect(opened?.end_at).toBe(Math.max(HUDDLE.start, NOW));
    await storySqlite().execute(
      `INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
       VALUES ('cap-2', ?, 'stopped', ?, ?, ?)`,
      [id, NOW, NOW, NOW],
    );

    await stopped(id);

    const [closed] = await storySqlite().select<{ end_at: number }>('SELECT end_at FROM meetings');
    expect(closed?.end_at).toBe(NOW);
  });

  it('keeps the scheduled end of a calendar event that has no call link', async () => {
    await ensured({ call: { ...SYNC, link: null }, isTracked: false });

    const [row] = await storySqlite().select<{ end_at: number }>('SELECT end_at FROM meetings');
    expect(row?.end_at).toBe(SYNC.end);
  });

  it('never touches the row of a calendar event, whatever the stop says', async () => {
    const id = await ensured({ call: SYNC, isTracked: false });

    await stopped(id);

    expect(await meetingCount()).toBe(1);
  });
});

type RejoinParams = {
  readonly family: string;
  readonly episode: number;
  readonly at: number;
};

const callOf = ({ family, episode, at }: RejoinParams): ChipCall =>
  adhocCallOf({
    family: {
      family,
      label: family === 'discord' ? 'Discord' : 'Slack',
      kind: 'app',
      phase: 'present',
      episode,
      startedAtMs: at,
      goneAtMs: null,
      isMeasured: false,
      canEndByPresence: false,
      canFollowMute: false,
    },
  });

type HeardParams = {
  readonly id: string;
  readonly state: 'stopped' | 'recording';
};

const heard = async ({ id, state }: HeardParams): Promise<void> => {
  await storySqlite().execute(
    `INSERT INTO meeting_captures (id, meeting_id, state, started_at, created_at, updated_at)
     VALUES ('cap-heard', ?, ?, ?, ?, ?)`,
    [id, state, NOW, NOW, NOW],
  );
  await storySqlite().execute(
    `INSERT INTO meeting_segments
       (id, capture_id, seq, channel, start_ms, end_ms, text, created_at, updated_at)
     VALUES ('seg-heard', 'cap-heard', 0, 'call', 0, 1000, 'hello', ?, ?)`,
    [NOW, NOW],
  );
};

const rejoined = async ({ call, at }: { readonly call: ChipCall; readonly at: number }) => {
  const meeting = await ensureMeetingOfCall({ call, now: at });
  if (!meeting.isOk) {
    throw new Error('the meeting row was not made');
  }
  return meeting.value.id;
};

describe('leaving a call and joining it again', () => {
  const first = callOf({ family: 'discord', episode: 1, at: NOW });

  it('continues the same meeting when the same app comes back within a few minutes', async () => {
    const id = await ensured({ call: first, isTracked: true });
    await heard({ id, state: 'stopped' });
    await stopped(id);

    const again = await rejoined({
      call: callOf({ family: 'discord', episode: 2, at: NOW + 2 * 60_000 }),
      at: NOW + 2 * 60_000,
    });

    expect(again).toBe(id);
    expect(await meetingCount()).toBe(1);
  });

  it('keeps a separate meeting once the gap is long', async () => {
    const id = await ensured({ call: first, isTracked: true });
    await heard({ id, state: 'stopped' });
    await stopped(id);

    const later = await rejoined({
      call: callOf({ family: 'discord', episode: 2, at: NOW + 20 * 60_000 }),
      at: NOW + 20 * 60_000,
    });

    expect(later).not.toBe(id);
    expect(await meetingCount()).toBe(2);
  });

  it('keeps a separate meeting for another app, even a minute later', async () => {
    const id = await ensured({ call: first, isTracked: true });
    await heard({ id, state: 'stopped' });
    await stopped(id);

    const other = await rejoined({
      call: callOf({ family: 'slack', episode: 1, at: NOW + 60_000 }),
      at: NOW + 60_000,
    });

    expect(other).not.toBe(id);
  });

  it('never continues a meeting that is still recording', async () => {
    const id = await ensured({ call: first, isTracked: true });
    await heard({ id, state: 'recording' });
    await stopped(id);

    const other = await rejoined({
      call: callOf({ family: 'discord', episode: 2, at: NOW + 60_000 }),
      at: NOW + 60_000,
    });

    expect(other).not.toBe(id);
  });

  it('returns to the same row when the call is the same calendar event', async () => {
    const id = await ensured({ call: SYNC, isTracked: false });
    await heard({ id, state: 'stopped' });

    expect(await rejoined({ call: SYNC, at: NOW + 3 * 60_000 })).toBe(id);
    expect(await meetingCount()).toBe(1);
  });
});
