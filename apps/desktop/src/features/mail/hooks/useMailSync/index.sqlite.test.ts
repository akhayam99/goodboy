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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailFailureKind,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useMailSync } from './index';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  vi.useFakeTimers({ toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('reading outside the mail page', () => {
  it('never may open Mail, at start or on a change of workspace', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const first = nextWorkspaceId();
    const second = nextWorkspaceId();
    const view = renderHook(({ workspaceId }) => useMailSync({ workspaceId, shownKey: '' }), {
      initialProps: { workspaceId: first },
    });
    view.rerender({ workspaceId: second });
    view.unmount();

    expect(loadMail.mock.calls).toEqual([
      [{ workspaceId: first, canOpenMail: false }],
      [{ workspaceId: second, canOpenMail: false }],
    ]);
  });
});

describe('leaving the workspace', () => {
  it('stops the rounds of the workspace that was left', () => {
    const loadMail = vi.fn(async () => undefined);
    const leaveMail = vi.fn();
    useAppStore.setState({ loadMail, leaveMail });
    const workspaceId = nextWorkspaceId();
    const view = renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    expect(leaveMail).not.toHaveBeenCalled();

    view.unmount();

    expect(leaveMail.mock.calls).toEqual([[{ workspaceId }]]);
  });
});

describe('waiting for Mail', () => {
  it('reads again after the rest Mail needs, and not once the workspace is left', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const workspaceId = nextWorkspaceId();
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const rest = ({ readAt }: { readonly readAt: number }) =>
      act(() =>
        useAppStore.setState({
          mailInboxes: {
            [workspaceId]: {
              list: {
                items: [],
                failedAccounts: [],
                sentMissing: [],
                isCut: false,
                isPartial: true,
                missed: 0,
                isWaking: false,
                isBusy: true,
                waitMs: 60_000,
                listedAt: null,
              },
              readAt,
              error: null,
              isStopped: false,
            },
          },
        }),
      );
    const view = renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    loadMail.mockClear();

    rest({ readAt: 1 });
    vi.advanceTimersByTime(59_000);
    expect(loadMail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(loadMail.mock.calls).toEqual([[{ workspaceId, canOpenMail: false }]]);

    rest({ readAt: 2 });
    view.unmount();
    vi.advanceTimersByTime(60_000);
    expect(loadMail).toHaveBeenCalledTimes(1);
  });
});

describe('reading on focus', () => {
  it('reads at most once a minute', () => {
    const loadMail = vi.fn(async () => undefined);
    useAppStore.setState({ loadMail });
    const workspaceId = nextWorkspaceId();
    renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
    loadMail.mockClear();
    const focus = () => window.dispatchEvent(new Event('focus'));

    focus();
    focus();
    vi.advanceTimersByTime(59_000);
    focus();
    expect(loadMail).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2_000);
    focus();
    expect(loadMail).toHaveBeenCalledTimes(2);
  });
});

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;

const BOX: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-work' }),
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: 10,
};

type InboxParams = {
  readonly workspaceId: WorkspaceId;
  readonly failure?: MailFailureKind;
  readonly error?: string;
};

const inboxNow = ({ workspaceId, failure, error }: InboxParams) =>
  act(() =>
    useAppStore.setState({
      mailInboxes: {
        [workspaceId]: {
          list: {
            items: [],
            failedAccounts:
              failure === undefined
                ? []
                : [{ accountId: BOX.id, kind: failure, message: 'no answer' }],
            sentMissing: [],
            isCut: false,
            isPartial: false,
            missed: 0,
            isWaking: false,
            isBusy: false,
            waitMs: 0,
            listedAt: null,
          },
          readAt: Date.now(),
          error: error ?? null,
          isStopped: false,
        },
      },
    }),
  );

const setHidden = (isHidden: boolean) =>
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(isHidden ? 'hidden' : 'visible');

const watching = () => {
  const loadMail = vi.fn(async () => undefined);
  const workspaceId = nextWorkspaceId();
  useAppStore.setState({ loadMail });
  stubStoryInvoke({ mail_watch: undefined });
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  });
  renderHook(() => useMailSync({ workspaceId, shownKey: '' }));
  loadMail.mockClear();
  return { loadMail, workspaceId };
};

describe('reading by itself', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads again when the list is five minutes old', () => {
    const { loadMail, workspaceId } = watching();
    inboxNow({ workspaceId });

    vi.advanceTimersByTime(4 * MINUTE_MS);
    expect(loadMail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MINUTE_MS + 30 * SECOND_MS);
    expect(loadMail).toHaveBeenCalledTimes(1);
  });

  it('asks less often while the window is hidden', () => {
    const { loadMail, workspaceId } = watching();
    inboxNow({ workspaceId });
    setHidden(true);

    vi.advanceTimersByTime(14 * MINUTE_MS);
    expect(loadMail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(MINUTE_MS + 30 * SECOND_MS);
    expect(loadMail).toHaveBeenCalledTimes(1);
  });

  it('tries a failed read again within a minute and a half', () => {
    const { loadMail, workspaceId } = watching();
    inboxNow({ workspaceId, error: 'No route to the host' });

    vi.advanceTimersByTime(MINUTE_MS + 30 * SECOND_MS);
    expect(loadMail).toHaveBeenCalledTimes(1);

    loadMail.mockClear();
    inboxNow({ workspaceId, failure: 'network' });
    vi.advanceTimersByTime(MINUTE_MS + 30 * SECOND_MS);
    expect(loadMail).toHaveBeenCalledTimes(1);
  });

  it('does not hurry back to a mailbox that refused the password', () => {
    const { loadMail, workspaceId } = watching();
    inboxNow({ workspaceId, failure: 'sign_in_refused' });

    vi.advanceTimersByTime(4 * MINUTE_MS);
    expect(loadMail).not.toHaveBeenCalled();
  });

  it('reads as soon as the Mac is awake again', () => {
    const { loadMail, workspaceId } = watching();
    inboxNow({ workspaceId });
    vi.advanceTimersByTime(30 * SECOND_MS);

    vi.setSystemTime(Date.now() + 3 * MINUTE_MS);
    vi.advanceTimersByTime(30 * SECOND_MS);

    expect(loadMail.mock.calls).toEqual([[{ workspaceId, canOpenMail: false, isFresh: true }]]);
  });

  it('reads when the network is back and when the window is seen again', () => {
    const { loadMail, workspaceId } = watching();
    inboxNow({ workspaceId });

    window.dispatchEvent(new Event('online'));
    expect(loadMail).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2 * MINUTE_MS);
    setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(loadMail).toHaveBeenCalledTimes(1);
    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(loadMail).toHaveBeenCalledTimes(2);
  });
});

type WatchArgs = {
  readonly accounts: ReadonlyArray<MailAccount>;
  readonly isRestart: boolean;
};

const connectedTo = async () => {
  const workspaceId = nextWorkspaceId();
  await insertWorkspace({
    db: await storySqlite(),
    workspace: buildStoryWorkspace({ id: workspaceId }),
  });
  const watched: Array<string> = [];
  const handlers = {
    mail_connect: BOX,
    mail_forget: undefined,
    mail_list: undefined,
    mail_watch: ({ accounts, isRestart }: WatchArgs) => {
      const ids = accounts.map(({ id }) => id).join(' ');
      watched.push(isRestart === true ? `again ${ids}` : ids);
    },
  };
  stubStoryInvoke(handlers);
  await useAppStore.getState().connectMailAccount({
    workspaceId,
    request: { address: BOX.address, host: BOX.host, port: 993, password: 'for-tests' },
  });
  const loadMail = vi.fn(async () => undefined);
  useAppStore.setState({ loadMail });
  return { workspaceId, watched, handlers, loadMail };
};

describe('watching the mailboxes', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
  });

  it('watches the mailboxes of a second window too', async () => {
    const { workspaceId, watched } = await connectedTo();
    Reflect.set(window, '__TAURI_INTERNALS__', {
      metadata: {
        currentWindow: { label: 'workspace-2' },
        currentWebview: { label: 'workspace-2' },
      },
    });
    const view = renderHook(() => useMailSync({ workspaceId, shownKey: BOX.id }));

    await vi.waitFor(() => expect(watched).toEqual([BOX.id]));
    view.unmount();
    await vi.waitFor(() => expect(watched).toEqual([BOX.id, '']));
  });

  it('ends on the workspace that is open, however slow the one before was', async () => {
    const { workspaceId, watched, handlers } = await connectedTo();
    const release: Array<() => void> = [];
    stubStoryInvoke({
      ...handlers,
      mail_watch: async (args: WatchArgs) => {
        if (args.accounts.length === 0 && release.length === 0) {
          await new Promise<void>((resolve) => release.push(resolve));
        }
        handlers.mail_watch(args);
      },
    });
    const first = renderHook(() => useMailSync({ workspaceId, shownKey: BOX.id }));
    await vi.waitFor(() => expect(watched).toEqual([BOX.id]));
    first.unmount();
    renderHook(() => useMailSync({ workspaceId, shownKey: BOX.id }));
    await vi.waitFor(() => expect(release).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 100));
    release[0]?.();

    await vi.waitFor(() => expect(watched).toHaveLength(3));
    expect(watched).toEqual([BOX.id, '', BOX.id]);
  });

  it('starts the watch again when the network is back', async () => {
    const { workspaceId, watched } = await connectedTo();
    renderHook(() => useMailSync({ workspaceId, shownKey: BOX.id }));
    await vi.waitFor(() => expect(watched).toEqual([BOX.id]));

    window.dispatchEvent(new Event('online'));

    await vi.waitFor(() => expect(watched).toEqual([BOX.id, `again ${BOX.id}`]));
  });

  it('does not watch a mailbox that refused the password until it answers', async () => {
    const { workspaceId, watched } = await connectedTo();
    renderHook(() => useMailSync({ workspaceId, shownKey: BOX.id }));
    await vi.waitFor(() => expect(watched).toEqual([BOX.id]));

    inboxNow({ workspaceId, failure: 'sign_in_refused' });
    await vi.waitFor(() => expect(watched).toEqual([BOX.id, '']));
    inboxNow({ workspaceId });
    await vi.waitFor(() => expect(watched).toEqual([BOX.id, '', BOX.id]));
  });
});
