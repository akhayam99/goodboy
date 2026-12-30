// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  ADA,
  ME,
  channelOf,
  nowAt,
  reachOf,
  said,
  threadOf,
  tsAt,
} from '../../rows/testing/teamFixtures';
import type { TeamRow } from '../../rows/teamRowTypes';
import { useTeamFeed } from '../useTeamFeed';
import { useTeamActions } from './index';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const PERSON = { teamId: 'T1', userId: ME };
const QUESTION = said({ at: 0, by: ADA, text: `<@${ME}> can you look?` });

const rowNow = (): TeamRow => {
  const row = useAppStore.getState().teamFeeds[workspaceId]?.rows[0];
  if (row === undefined) {
    throw new Error('no row');
  }
  return row;
};

const ready = async () => {
  renderHook(() => useTeamFeed({ workspaceId, slackKey: 'a' }));
  await waitFor(() => expect(rowNow().place).toBe('forYou'));
  return renderHook(() => useTeamActions()).result.current;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: 600 }) });
  await resetStoryStore();
  await openStorySqlite();
  workspaceId = nextWorkspaceId();
  const channel = channelOf({
    readAt: 1,
    messages: [QUESTION],
  });
  stubStoryInvoke({
    slack_reader_watch: () => PERSON,
    slack_snapshot: () => ({ ...PERSON, ...reachOf(), channels: [channel] }),
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useTeamActions', () => {
  it.each([
    { kind: 'done', place: 'channel', message: 'Done.' },
    { kind: 'later', place: 'later', message: 'Back tomorrow at 9:00.' },
  ] as const)('puts a row away with $kind and brings it back with undo', async (press) => {
    const actions = await ready();

    expect(await actions[press.kind]({ row: rowNow() })).toBe(true);
    expect(rowNow().place).toBe(press.place);
    expect(useAppStore.getState().undoNotices.map(({ toast }) => toast.message)).toEqual([
      press.message,
    ]);

    expect(await useAppStore.getState().undoLastOperation()).toBe(true);
    expect(rowNow().place).toBe('forYou');
  });

  it.each([
    { kind: 'done', place: 'channel' },
    { kind: 'later', place: 'later' },
  ] as const)('brings a row back after $kind when a mention nobody read arrives', async (press) => {
    const actions = await ready();
    const moved = { ...QUESTION, replyCount: 1, latestReplyTs: tsAt({ at: 300 }) };
    const apply = (channel: Parameters<typeof channelOf>[0]) =>
      useAppStore.getState().applySlackSnapshot({
        workspaceId,
        channelId: 'C1',
        snapshot: {
          ...PERSON,
          ...reachOf(),
          channels: [channelOf({ readAt: 1, messages: [moved], ...channel })],
          threadFailures: [],
        },
      });
    await apply({ revision: 2, repliesReadTo: tsAt({ at: 0 }) });

    expect(await actions[press.kind]({ row: rowNow() })).toBe(true);
    expect(rowNow()).toMatchObject({ place: press.place, isNew: true });

    const mention = said({ at: 300, by: ADA, thread: 0, text: `<@${ME}> it broke again` });
    await apply({
      revision: 3,
      repliesReadTo: mention.ts,
      threads: [threadOf({ messages: [moved, mention] })],
    });
    expect(rowNow()).toMatchObject({ place: 'forYou', reasonTs: mention.ts, isNew: true });
  });

  it('keeps the row and offers no undo when the press was not saved', async () => {
    const warned = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const actions = await ready();
    injectDbFault({ match: /team_marks/, message: 'disk full' });

    expect(await actions.done({ row: rowNow() })).toBe(false);

    expect(rowNow().place).toBe('forYou');
    expect(useAppStore.getState().undoStack).toEqual([]);
    warned.mockRestore();
  });
});
