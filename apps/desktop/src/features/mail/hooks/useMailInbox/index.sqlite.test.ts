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
import { act, renderHook, waitFor } from '@testing-library/react';
import type { MailList, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MAIL_NOW, mailMessageOf } from '../../view/testing/mailMessageOf';
import { useMailInbox } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

const HOURS_TO_NOW = (MAIL_NOW - Date.now()) / 3_600_000;

const NOTICE = mailMessageOf({
  uid: 2,
  from: 'no-reply@acme.example',
  name: 'Acme sign in',
  subject: 'Your sign-in code is 482913',
  text: 'Your sign-in code is 482913.',
  hoursAgo: HOURS_TO_NOW + 2,
});

const ASK = mailMessageOf({
  uid: 1,
  from: 'nora@northwind.example',
  name: 'Nora Vale',
  subject: 'Refund rounding on two invoices',
  text: 'Can you tell me if the fix lands by Friday?',
  hoursAgo: HOURS_TO_NOW + 1,
});

type ShowParams = {
  readonly workspaceId: WorkspaceId;
  readonly items: MailList['items'];
  readonly isPartial: boolean;
};

const show = ({ workspaceId, items, isPartial }: ShowParams): void =>
  useAppStore.setState({
    mailInboxes: {
      [workspaceId]: {
        readAt: Date.now(),
        error: null,
        isStopped: false,
        list: {
          items,
          failedAccounts: [],
          sentMissing: [],
          isCut: false,
          isPartial,
          missed: 0,
          isWaking: false,
          isBusy: false,
          waitMs: 0,
          listedAt: null,
        },
      },
    },
  });

describe('the end of a read', () => {
  it('calls the list whole only once the view of that list is drawn', async () => {
    const workspaceId = nextWorkspaceId();
    show({ workspaceId, items: [NOTICE], isPartial: true });
    const drawn: Array<number> = [];
    const { result } = renderHook(() => {
      const read = useMailInbox({ workspaceId });
      if (read.isReadWhole) {
        drawn.push(read.view?.you.length ?? 0);
      }
      return read;
    });
    await waitFor(() => expect(result.current.view).not.toBeNull());
    expect(result.current.isReadWhole).toBe(false);

    act(() => show({ workspaceId, items: [ASK, NOTICE], isPartial: false }));
    await waitFor(() => expect(result.current.isReadWhole).toBe(true));

    expect(new Set(drawn)).toEqual(new Set([1]));
  });
});
