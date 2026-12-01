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

  it('never touches the row of a calendar event, whatever the stop says', async () => {
    const id = await ensured({ call: SYNC, isTracked: false });

    await stopped(id);

    expect(await meetingCount()).toBe(1);
  });
});
