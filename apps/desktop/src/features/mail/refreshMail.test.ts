// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { brandId, type MailAccountId, type WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { MAIL_REFRESH } from '../commands/map/mailRefresh';
import { refreshMailEntries } from '../palette/sources/refreshMailEntries';

let store: StoryStore;
let workspaceId: WorkspaceId;
const loadMail = vi.fn(async () => undefined);

type ReasonParams = {
  readonly hasMailbox: boolean;
  readonly isKnown: boolean;
};

const reasonOf = ({ hasMailbox, isKnown }: ReasonParams): string | null => {
  store.setState({
    mailAccounts: isKnown ? [] : null,
    mailWorkspaceAccounts: hasMailbox
      ? [{ workspaceId, accountId: brandId<MailAccountId>({ value: 'box-work' }) }]
      : [],
  });
  return MAIL_REFRESH.pre?.({ args: {}, state: store.getState() })?.reason ?? null;
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  workspaceId = nextWorkspaceId();
  loadMail.mockClear();
  store.setState({ loadMail, currentWorkspaceId: workspaceId });
});

afterEach(() => vi.restoreAllMocks());

describe('Refresh mail', () => {
  it('shows in the palette only when the workspace shows a mailbox', () => {
    expect(refreshMailEntries({ workspaceId, hasMailbox: false })).toEqual([]);
    expect(refreshMailEntries({ workspaceId: null, hasMailbox: true })).toEqual([]);
    expect(refreshMailEntries({ workspaceId, hasMailbox: true }).map((row) => row.label)).toEqual([
      'Refresh mail',
    ]);
  });

  it('opens the page and makes Mail fetch, as a press on the page does', () => {
    store.setState({ appStudio: null });

    refreshMailEntries({ workspaceId, hasMailbox: true })[0]?.run();

    expect(store.getState().appStudio?.kind).toBe('mail');
    expect(loadMail).toHaveBeenCalledExactlyOnceWith({
      workspaceId,
      canOpenMail: true,
      isFresh: true,
      isPressed: true,
    });
  });

  it('reads at once when the page is already open', () => {
    store.setState({ appStudio: { kind: 'mail' } });

    refreshMailEntries({ workspaceId, hasMailbox: true })[0]?.run();

    expect(loadMail).toHaveBeenCalledExactlyOnceWith({
      workspaceId,
      canOpenMail: true,
      isFresh: true,
      isPressed: true,
    });
  });

  it('says out loud that no mailbox is shown, and never before the mailboxes are read', () => {
    expect(reasonOf({ hasMailbox: false, isKnown: true })).toBe(
      'This workspace shows no mailbox. Add one on the Mail page.',
    );
    expect(reasonOf({ hasMailbox: false, isKnown: false })).toBeNull();
    expect(reasonOf({ hasMailbox: true, isKnown: true })).toBeNull();
  });
});
