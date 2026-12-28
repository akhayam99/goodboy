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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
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
import { useMailActions } from './index';

let useAppStore: StoryStore;

const entryOf = async () => {
  const row = await mailViewRowOf({
    marks: [],
    mails: [mailMessageOf({ from: 'nora@northwind.example', subject: 'Refund' })],
    row: {
      key: 'talk:1',
      kind: 'person',
      reason: 'alone',
      turn: 'yours',
      work: 'reply',
      sessionId: null,
      isFirstContact: false,
      lockedIds: [],
    },
  });
  return mailEntryOf({ row, now: MAIL_NOW });
};

const marks = () => rowsOf({ sql: 'SELECT kind FROM mail_marks' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

describe('undo of the mail actions', () => {
  it('takes the done mark back with undo', async () => {
    const { result } = renderHook(() => useMailActions());
    await result.current.done({ entry: await entryOf() });
    expect(await marks()).toEqual([{ kind: 'done' }]);

    await useAppStore.getState().undoLastOperation();

    expect(await marks()).toEqual([]);
  });

  it('takes a later mark and a hidden sender back with undo', async () => {
    const { result } = renderHook(() => useMailActions());
    await result.current.later({ entry: await entryOf() });
    await result.current.hideSender({ address: 'nora@northwind.example' });

    await useAppStore.getState().undoLastOperation();
    await useAppStore.getState().undoLastOperation();

    expect(await marks()).toEqual([]);
    expect(await rowsOf({ sql: 'SELECT kind FROM mail_hides' })).toEqual([]);
  });

  it('takes a whole cleared zone back with one undo', async () => {
    const { result } = renderHook(() => useMailActions());
    await result.current.clear({ entries: [await entryOf()] });

    await useAppStore.getState().undoLastOperation();

    expect(await marks()).toEqual([]);
  });
});
