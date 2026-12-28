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
const undoList = vi.fn(async () => true);
vi.mock('../../work/addMailToList', () => ({
  addMailToList: async () => ({ isOk: true, undo: undoList }),
}));

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  type StoryStore,
} from '../../../../store/storyHarness';
import { mailEntryOf } from '../../view/mailEntryOf';
import { mailViewRowOf } from '../../view/mailViewRowOf';
import { MAIL_NOW, mailMessageOf } from '../../view/testing/mailMessageOf';
import { useMailActions } from '../useMailActions';
import { useMailDock } from './index';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  workspaceId = nextWorkspaceId();
});

describe('undo of adding a mail to Notes', () => {
  it('hands the undo of the list to the undo stack', async () => {
    const message = mailMessageOf({ from: 'billing@acme.example', subject: 'Invoice 12' });
    const row = await mailViewRowOf({
      marks: [],
      mails: [message],
      row: {
        key: 'money:acme.example:12',
        kind: 'money',
        reason: 'alone',
        turn: 'yours',
        work: 'list',
        sessionId: null,
        isFirstContact: false,
        lockedIds: [],
      },
    });
    const entry = mailEntryOf({ row, now: MAIL_NOW });
    const { result } = renderHook(() =>
      useMailDock({
        workspaceId,
        entry,
        message,
        projects: [],
        actions: useMailActions(),
        takeAct: () => false,
      }),
    );

    await act(() => result.current.runJob());
    expect(await rowsOf({ sql: 'SELECT kind FROM mail_marks' })).toEqual([{ kind: 'done' }]);
    const [added] = useAppStore.getState().undoStack;
    await useAppStore.getState().undoLastOperation({ id: added?.id });

    expect(undoList).toHaveBeenCalledTimes(1);
  });
});
