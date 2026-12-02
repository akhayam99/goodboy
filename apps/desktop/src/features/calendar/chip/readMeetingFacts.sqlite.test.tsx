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
import { brandId, type CalendarSourceId } from '@goodboy/types';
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
import type { ChipCall } from './callChipTypes';
import { ensureMeetingOfCall } from './ensureMeetingOfCall';
import { readMeetingFacts } from './readMeetingFacts';

const NOW = new Date(2026, 11, 1, 14, 5).getTime();
const SOURCE_ID = 'northwind-team';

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
  key: {
    sourceId: brandId<CalendarSourceId>({ value: SOURCE_ID }),
    eventUid: 'harborline-sync',
    occurrenceDate: NOW,
  },
  link: 'https://meet.google.com/abc-defg-hij',
  isLinkTrusted: true,
  people: [],
};

let useAppStore: StoryStore;

const meetingIdOf = async ({ call }: { readonly call: ChipCall }): Promise<string> => {
  const meeting = await ensureMeetingOfCall({ call, now: NOW });
  if (!meeting.isOk) {
    throw new Error('the meeting row was not made');
  }
  return meeting.value.id;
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
  await storySqlite().execute(
    'INSERT INTO calendar_sources (id, kind, label, host, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [SOURCE_ID, 'ics', 'Northwind team', 'calendar.northwind.example', 1, 1],
  );
});

afterEach(cleanup);

describe('the facts of a meeting row', () => {
  it('say a row with no calendar source is a call with no event, with no memory of the store', async () => {
    const meetingKey = await meetingIdOf({ call: HUDDLE });

    expect(await readMeetingFacts({ meetingKey })).toEqual({
      title: HUDDLE.title,
      endAt: HUDDLE.end,
      isAdHoc: true,
    });
  });

  it('say a row bound to a calendar source is not ad hoc', async () => {
    const meetingKey = await meetingIdOf({ call: SYNC });

    expect(await readMeetingFacts({ meetingKey })).toEqual({
      title: SYNC.title,
      endAt: SYNC.end,
      isAdHoc: false,
    });
  });

  it('keep a calendar meeting off the ad hoc rules after its calendar is disconnected', async () => {
    const meetingKey = await meetingIdOf({ call: SYNC });
    await storySqlite().execute('PRAGMA foreign_keys = ON');
    await storySqlite().execute('DELETE FROM calendar_sources WHERE id = ?', [SOURCE_ID]);
    const rows = await storySqlite().select<ReadonlyArray<{ source_id: string | null }>>(
      'SELECT source_id FROM meetings WHERE id = ?',
      [meetingKey],
    );

    expect(rows).toEqual([{ source_id: null }]);
    expect(await readMeetingFacts({ meetingKey })).toEqual({
      title: SYNC.title,
      endAt: SYNC.end,
      isAdHoc: false,
    });
  });
});
