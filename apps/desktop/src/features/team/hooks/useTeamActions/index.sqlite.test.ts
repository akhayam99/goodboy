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
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ADA, ME, channelOf, said } from '../../rows/testing/teamFixtures';
import type { TeamRow } from '../../rows/teamRowTypes';
import { useTeamFeed } from '../useTeamFeed';
import { useTeamActions } from './index';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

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
  await resetStoryStore();
  await openStorySqlite();
  workspaceId = nextWorkspaceId();
  const channel = channelOf({
    readAt: 1,
    messages: [said({ at: 0, by: ADA, text: `<@${ME}> can you look?` })],
  });
  stubStoryInvoke({
    slack_reader_watch: () => ({ teamId: 'T1', userId: ME }),
    slack_snapshot: () => ({ teamId: 'T1', userId: ME, channels: [channel] }),
  });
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
