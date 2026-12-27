// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

const { holder } = vi.hoisted(() => ({ holder: { backend: null as ChatBackend | null } }));

vi.mock('../../activeChatBackend', () => ({
  activeChatBackend: new Proxy(
    {},
    {
      get: (_target, key) =>
        holder.backend === null ? undefined : Reflect.get(holder.backend, key),
    },
  ),
}));

import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type {
  ChatId,
  ChatMessageId,
  ChatSessionLink,
  ChatSessionLinkId,
  ChatSummary,
  IsoDateTime,
  ProviderRunId,
  Session,
  SessionId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  CHAT_DAY,
  CHAT_WORKSPACE_ID,
  chatIdOf,
  newChatBackend,
  seedChats,
  type ChatSeed,
} from '../../../../__tests__/helpers/chatListFixtures';
import userEvent from '@testing-library/user-event';
import { pressKey } from '../../../../__tests__/helpers/pressKey';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { ChatBackend } from '../../chatBackend';
import { ageTokenOf } from './ageToken';
import type { RemovedChats } from '../../nextChatAfter';
import { ChatList } from './index';

vi.useFakeTimers({ toFake: ['Date'] });
vi.setSystemTime(new Date(2026, 8, 30, 12, 0, 0));

const MINUTE = 60_000;

const SEEDS: ReadonlyArray<ChatSeed> = [
  { key: 'release', title: 'Release checklist', ageMs: 5 * CHAT_DAY, isPinned: true },
  { key: 'consent', title: 'Where is the consent step?', ageMs: MINUTE },
  { key: 'changes', title: 'What changed in payments-api', ageMs: 3 * CHAT_DAY },
  { key: 'lunch', title: 'Lunch ideas near the office', ageMs: 9 * CHAT_DAY },
  { key: 'flaky', title: 'Flaky test in ledger-core', ageMs: 21 * CHAT_DAY },
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const NONE: ReadonlyArray<ChatSummary> = [];

type HarnessProps = {
  readonly onSelect: (chatId: ChatId) => void;
  readonly onArchived: (removed: RemovedChats) => void;
  readonly onDeleted: (removed: RemovedChats) => void;
};

const Harness = ({ onSelect, onArchived, onDeleted }: HarnessProps) => {
  const chats = useAppStore((state) => state.chatsByWorkspace[CHAT_WORKSPACE_ID] ?? NONE);
  return (
    <ToastProvider>
      <ChatList
        workspaceId={CHAT_WORKSPACE_ID}
        chats={chats}
        selectedId={null}
        onSelect={onSelect}
        onArchived={onArchived}
        onDeleted={onDeleted}
      />
    </ToastProvider>
  );
};

const renderList = async (seeds: ReadonlyArray<ChatSeed> = SEEDS) => {
  holder.backend = newChatBackend();
  await seedChats({ backend: holder.backend, seeds });
  await useAppStore.getState().loadChats({ workspaceId: CHAT_WORKSPACE_ID });
  const onSelect = vi.fn();
  const onArchived = vi.fn();
  const onDeleted = vi.fn();
  render(
    <ObjectMenuProvider>
      <Harness onSelect={onSelect} onArchived={onArchived} onDeleted={onDeleted} />
    </ObjectMenuProvider>,
  );
  await act(async () => undefined);
  return { onSelect, onArchived, onDeleted };
};

const titlesIn = (group: string): ReadonlyArray<string> =>
  within(screen.getByRole('region', { name: group }))
    .getAllByRole('button', { name: /^(?!Pin |Unpin |Archive |Delete |More actions|Select )/ })
    .map((button) => button.getAttribute('aria-label') ?? '')
    .filter((label) => label !== 'Archive idle');

const rowOf = (key: string): HTMLElement =>
  document.querySelector(`[data-chat-row="${chatIdOf({ key })}"]`) as HTMLElement;

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ unreadChatIds: [], chatStreams: {}, chatLinks: {} });
});

afterEach(cleanup);

describe('ChatList', () => {
  it('groups chats into Pinned, Today, This week and Earlier', async () => {
    await renderList();

    expect(titlesIn('Pinned')).toEqual(['Release checklist']);
    expect(titlesIn('Today')).toEqual(['Where is the consent step?']);
    expect(titlesIn('This week')).toEqual(['What changed in payments-api']);
    expect(titlesIn('Earlier')).toEqual([
      'Lunch ideas near the office',
      'Flaky test in ledger-core',
    ]);
  });

  it('ends the list on the same edges as the search field', async () => {
    await renderList();

    const list = screen.getByRole('navigation', { name: 'Chats' });
    const sideSpace = list.className.split(' ').filter((name) => /^[pm][xlr]-/.test(name));

    expect(sideSpace).toEqual([]);
  });

  it('marks the row of a running chat and the row of a chat with a new reply', async () => {
    await renderList();
    act(() =>
      useAppStore.setState({
        chatStreams: {
          [chatIdOf({ key: 'consent' })]: {
            runId: 'run-1' as ProviderRunId,
            messageId: 'message-1' as ChatMessageId,
            isStopping: false,
          },
        },
        unreadChatIds: [chatIdOf({ key: 'changes' }), chatIdOf({ key: 'consent' })],
      }),
    );

    within(rowOf('consent')).getByRole('img', { name: 'Answering' });
    expect(within(rowOf('consent')).queryByRole('img', { name: 'New reply, unseen' })).toBeNull();
    within(rowOf('changes')).getByRole('img', { name: 'New reply, unseen' });
    expect(within(rowOf('lunch')).queryByRole('img', { name: /Answering|New reply/ })).toBeNull();
    within(rowOf('lunch')).getByRole('img', { name: 'No new reply' });
  });

  it('dims idle chats and leaves their age to the Earlier group', async () => {
    await renderList();

    expect(rowOf('lunch').getAttribute('data-idle')).toBe('true');
    expect(rowOf('lunch').textContent).not.toMatch(/idle \d+d|ago/);
  });

  it('keeps the age in one non-wrapping token', async () => {
    await renderList();

    expect(ageTokenOf({ time: '14d ago' })).toBe('14d\u00a0ago');
    expect(ageTokenOf({ time: 'just now' })).toBe('just\u00a0now');
  });

  it('draws no actions on a row; right click opens its menu, and Delete waits in the archive', async () => {
    await renderList();
    const row = rowOf('lunch');

    expect(
      within(row).queryByRole('button', { name: 'Delete Lunch ideas near the office' }),
    ).toBeNull();
    expect(
      within(row).queryByRole('button', { name: 'More actions for Lunch ideas near the office' }),
    ).toBeNull();

    fireEvent.contextMenu(within(row).getByRole('button', { name: 'Lunch ideas near the office' }));

    await screen.findByRole('menuitem', { name: /Archive/ });
    expect(screen.queryByRole('menuitem', { name: /Delete/ })).toBeNull();
  });

  it('archives the idle chats with an undo', async () => {
    const { onArchived } = await renderList();

    fireEvent.click(screen.getByRole('button', { name: 'Archive idle' }));
    const undo = await screen.findByRole('button', { name: 'Undo' });
    screen.getByText('2 idle chats archived');
    expect(onArchived).toHaveBeenCalledWith(
      expect.objectContaining({
        removedIds: [chatIdOf({ key: 'lunch' }), chatIdOf({ key: 'flaky' })],
      }),
    );
    expect(rowOf('lunch')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Earlier' })).toBeNull();
    expect(
      within(screen.getByRole('navigation', { name: 'Chats' })).queryByRole('button', {
        name: 'Undo',
      }),
    ).toBeNull();

    fireEvent.click(undo);
    await waitFor(() => expect(titlesIn('Earlier')).toContain('Lunch ideas near the office'));
  });

  it('offers the same Undo toast for one chat from the row menu, and Cmd+Z brings it back', async () => {
    await renderList();

    fireEvent.contextMenu(screen.getByRole('button', { name: 'Lunch ideas near the office' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Archive' }));

    await screen.findByText('Chat archived');
    expect(rowOf('lunch')).toBeNull();

    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    await waitFor(() => expect(rowOf('lunch')).not.toBeNull());
  });

  it('reports a failed undo, keeps the chat archived, and Cmd+Z retries', async () => {
    const reportError = vi.spyOn(useAppStore.getState(), 'reportError');
    await renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Archive idle' }));
    const undo = await screen.findByRole('button', { name: 'Undo' });
    const failure = new Error('database is locked');
    if (holder.backend === null) {
      throw new Error('no chat backend');
    }
    vi.spyOn(holder.backend, 'setArchived').mockRejectedValueOnce(failure);

    fireEvent.click(undo);

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't undo the operation", error: failure }),
      ),
    );
    expect(rowOf('lunch')).toBeNull();

    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    await waitFor(() => expect(titlesIn('Earlier')).toContain('Lunch ideas near the office'));
  });

  it('filters by title and answer text', async () => {
    await renderList();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search chats' }), {
      target: { value: 'ledger' },
    });
    expect(screen.queryByRole('region', { name: 'Today' })).toBeNull();
    expect(titlesIn('Earlier')).toEqual(['Flaky test in ledger-core']);
  });

  it('opens a chat when its row is clicked', async () => {
    const { onSelect } = await renderList();

    fireEvent.click(screen.getByRole('button', { name: 'Where is the consent step?' }));
    expect(onSelect).toHaveBeenCalledWith(chatIdOf({ key: 'consent' }));
  });

  describe('row menu', () => {
    const openMenu = (title: string) =>
      fireEvent.contextMenu(screen.getByRole('button', { name: title }));

    it('opens on right click with the four actions of a live chat', async () => {
      await renderList();

      openMenu('Where is the consent step?');

      const items = screen.getAllByRole('menuitem').map((item) => item.textContent);
      expect(items).toEqual(['Rename', 'Pin', 'Mark as unread', 'Archive']);
    });

    it('renames in place: Enter saves, Escape cancels', async () => {
      await renderList();

      openMenu('Where is the consent step?');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
      const input = await screen.findByRole('textbox', { name: 'Rename chat' });
      fireEvent.change(input, { target: { value: 'Consent step' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      await waitFor(() => screen.getByRole('button', { name: 'Consent step' }));

      openMenu('What changed in payments-api');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
      const second = await screen.findByRole('textbox', { name: 'Rename chat' });
      fireEvent.keyDown(second, { key: 'Escape' });
      expect(screen.queryByRole('textbox', { name: 'Rename chat' })).toBeNull();
      screen.getByRole('button', { name: 'What changed in payments-api' });
    });

    it('keeps the field open with the error when the rename fails, and Retry saves', async () => {
      await renderList();
      if (holder.backend === null) {
        throw new Error('no chat backend');
      }
      vi.spyOn(holder.backend, 'rename').mockRejectedValueOnce(new Error('database is locked'));

      openMenu('Where is the consent step?');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
      const input = await screen.findByRole('textbox', { name: 'Rename chat' });
      fireEvent.change(input, { target: { value: 'Consent step' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect((await screen.findByRole('alert')).textContent).toContain('database is locked');
      expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Rename chat' }).value).toBe(
        'Consent step',
      );
      expect(screen.queryByRole('button', { name: 'Consent step' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

      await waitFor(() => screen.getByRole('button', { name: 'Consent step' }));
      expect(screen.queryByRole('textbox', { name: 'Rename chat' })).toBeNull();
    });

    it('says so when the new name is empty and saves nothing', async () => {
      await renderList();
      if (holder.backend === null) {
        throw new Error('no chat backend');
      }
      const rename = vi.spyOn(holder.backend, 'rename');

      openMenu('Where is the consent step?');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }));
      const input = await screen.findByRole('textbox', { name: 'Rename chat' });
      fireEvent.change(input, { target: { value: '   ' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(screen.getByRole('alert').textContent).toBe("Name can't be empty");
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
      expect(rename).not.toHaveBeenCalled();
    });

    it('marks a chat as unread', async () => {
      await renderList();

      openMenu('Lunch ideas near the office');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Mark as unread' }));

      expect(useAppStore.getState().unreadChatIds).toEqual([chatIdOf({ key: 'lunch' })]);
      within(rowOf('lunch')).getByRole('img', { name: 'New reply, unseen' });
    });

    it('keeps the row, shows no Undo and reports when the archive fails', async () => {
      const reportError = vi.spyOn(useAppStore.getState(), 'reportError');
      const { onArchived } = await renderList();
      const failure = new Error('database is locked');
      if (holder.backend === null) {
        throw new Error('no chat backend');
      }
      vi.spyOn(holder.backend, 'setArchived').mockRejectedValueOnce(failure);

      openMenu('Lunch ideas near the office');
      fireEvent.click(screen.getByRole('menuitem', { name: 'Archive' }));

      await waitFor(() =>
        expect(reportError).toHaveBeenCalledWith(
          expect.objectContaining({ title: "Couldn't archive the chat", error: failure }),
        ),
      );
      expect(onArchived).not.toHaveBeenCalled();
      expect(rowOf('lunch')).not.toBeNull();
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    });
  });

  describe('archived view', () => {
    const ARCHIVED: ReadonlyArray<ChatSeed> = [
      ...SEEDS,
      {
        key: 'invoice',
        title: 'Northwind invoice export format',
        ageMs: 3 * CHAT_DAY,
        isArchived: true,
      },
      { key: 'sign', title: 'Acme webhook signing', ageMs: 2 * CHAT_DAY, isArchived: true },
    ];

    it('shows the Archived row only when something is archived', async () => {
      await renderList();

      expect(screen.queryByText(/Archived \d/)).toBeNull();
    });

    it('switches the rail to the archived chats and back', async () => {
      await renderList(ARCHIVED);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      screen.getByRole('button', { name: 'Northwind invoice export format' });
      screen.getByRole('heading', { name: 'Archived' });
      fireEvent.click(screen.getByRole('button', { name: 'Back to Chat' }));
      screen.getByRole('searchbox', { name: 'Search chats' });
      expect(document.querySelector('[data-slot="back"]')).toBeNull();
    });

    it('restores one chat', async () => {
      await renderList(ARCHIVED);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Restore Acme webhook signing' }));

      await waitFor(() =>
        expect(
          useAppStore
            .getState()
            .chatsByWorkspace[CHAT_WORKSPACE_ID]?.some(
              (chat) => chat.id === chatIdOf({ key: 'sign' }),
            ),
        ).toBe(true),
      );
    });

    it('deletes one archived chat after a confirm without an archive option', async () => {
      const { onDeleted } = await renderList(ARCHIVED);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete Acme webhook signing' }));
      const dialog = screen.getByRole('dialog', { name: 'Delete "Acme webhook signing"?' });
      expect(within(dialog).queryByRole('button', { name: 'Archive instead' })).toBeNull();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete chat' }));

      await waitFor(() =>
        expect(onDeleted).toHaveBeenCalledWith(
          expect.objectContaining({ removedIds: [chatIdOf({ key: 'sign' })] }),
        ),
      );
      expect(screen.queryByRole('button', { name: 'Acme webhook signing' })).toBeNull();
    });

    it('offers Restore and Delete on right click, and asks before it deletes', async () => {
      const { onDeleted } = await renderList(ARCHIVED);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      fireEvent.contextMenu(screen.getByRole('button', { name: 'Acme webhook signing' }));
      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'Restore',
        'Delete',
      ]);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
      const panel = screen.getByText('Delete chat?').closest('[data-menu-panel]');
      expect(onDeleted).not.toHaveBeenCalled();

      if (!(panel instanceof HTMLElement)) {
        throw new Error('the question is not in the menu');
      }
      fireEvent.click(within(panel).getByRole('button', { name: 'Delete' }));
      await waitFor(() =>
        expect(onDeleted).toHaveBeenCalledWith(
          expect.objectContaining({ removedIds: [chatIdOf({ key: 'sign' })] }),
        ),
      );
    });

    it('keeps the row and reports when the delete fails', async () => {
      const reportError = vi.spyOn(useAppStore.getState(), 'reportError');
      const { onDeleted } = await renderList(ARCHIVED);
      const failure = new Error('database is locked');
      if (holder.backend === null) {
        throw new Error('no chat backend');
      }
      vi.spyOn(holder.backend, 'deleteChats').mockRejectedValueOnce(failure);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete Acme webhook signing' }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete chat' }));

      await waitFor(() =>
        expect(reportError).toHaveBeenCalledWith(
          expect.objectContaining({ title: "Couldn't delete the chat", error: failure }),
        ),
      );
      expect(onDeleted).not.toHaveBeenCalled();
      screen.getByRole('button', { name: 'Acme webhook signing' });
    });

    it('deletes every archived chat after one popover confirm', async () => {
      const { onDeleted } = await renderList(ARCHIVED);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete all' }));
      const dialog = screen.getByRole('dialog', { name: 'Delete 2 archived chats?' });
      expect(dialog.closest('[data-dropdown-portal]')).not.toBeNull();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete 2 chats' }));

      await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
      expect(onDeleted).toHaveBeenCalledWith(
        expect.objectContaining({
          removedIds: expect.arrayContaining([
            chatIdOf({ key: 'invoice' }),
            chatIdOf({ key: 'sign' }),
          ]),
        }),
      );
    });

    it('keeps the code of an answer cut inside a fence in the archived snippet and search', async () => {
      const cut = ['```ts', 'const retryLimit = 3;'.padEnd(300, ' ')].join('\n').slice(0, 240);
      await renderList([
        { key: 'cut', title: 'Harborline retries', ageMs: 1000, isArchived: true, answer: cut },
      ]);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 1/ }));
      expect(screen.queryByText('No answer yet')).toBeNull();
      expect(screen.getByText(/const retryLimit = 3;/)).toBeDefined();
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search archived chats' }), {
        target: { value: 'retrylimit' },
      });
      expect(screen.getByText(/const retryLimit = 3;/)).toBeDefined();
    });

    it('searches the archived chats', async () => {
      await renderList(ARCHIVED);

      fireEvent.click(await screen.findByRole('button', { name: /Archived 2/ }));
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search archived chats' }), {
        target: { value: 'webhook' },
      });

      expect(screen.queryByRole('button', { name: 'Northwind invoice export format' })).toBeNull();
      screen.getByRole('button', { name: 'Acme webhook signing' });
    });
  });

  describe('truncated fence', () => {
    it('shows the code of an answer cut inside a fence instead of No answer yet', async () => {
      const cut = ['```ts', 'const retryLimit = 3;'.padEnd(300, ' ')].join('\n').slice(0, 240);
      await renderList([{ key: 'cut', title: 'Harborline retries', ageMs: 1000, answer: cut }]);

      expect(screen.queryByText('No answer yet')).toBeNull();
      expect(screen.getByText(/const retryLimit = 3;/)).toBeDefined();
    });
  });

  describe('session marker', () => {
    const linkOf = (chatKey: string, sessionId: string): ChatSessionLink => ({
      id: `link-${chatKey}-${sessionId}` as ChatSessionLinkId,
      chatId: chatIdOf({ key: chatKey }),
      sessionId: sessionId as ChatSessionLink['sessionId'],
      messageId: null,
      kind: 'new',
      createdAt: new Date().toISOString() as IsoDateTime,
    });
    const sessionOf = (id: string, goal: string, deletedAt?: string): Session =>
      aSession({
        id: id as SessionId,
        goal,
        ...(deletedAt !== undefined && { deletedAt: deletedAt as IsoDateTime }),
      });

    it('shows a session mark on a linked chat and none on the others', async () => {
      await renderList();
      act(() =>
        useAppStore.setState({
          chatLinks: { [chatIdOf({ key: 'consent' })]: [linkOf('consent', 's1')] },
          sessions: [sessionOf('s1', 'Ask for consent again')],
        }),
      );

      within(rowOf('consent')).getByRole('button', {
        name: 'Open the session Ask for consent again',
      });
      expect(within(rowOf('consent')).queryByText('session')).toBeNull();
      expect(
        within(rowOf('lunch')).queryByRole('button', { name: /^Open the session/ }),
      ).toBeNull();
    });

    it('counts several sessions', async () => {
      await renderList();
      act(() =>
        useAppStore.setState({
          chatLinks: {
            [chatIdOf({ key: 'consent' })]: [linkOf('consent', 's1'), linkOf('consent', 's2')],
          },
          sessions: [sessionOf('s1', 'One'), sessionOf('s2', 'Two')],
        }),
      );

      within(rowOf('consent')).getByText('2');
      expect(within(rowOf('consent')).queryByText('2 sessions')).toBeNull();
    });

    it('ignores links to deleted or missing sessions', async () => {
      await renderList();
      act(() =>
        useAppStore.setState({
          chatLinks: {
            [chatIdOf({ key: 'consent' })]: [linkOf('consent', 's1'), linkOf('consent', 's2')],
          },
          sessions: [sessionOf('s1', 'Gone', '2026-09-01T00:00:00.000Z')],
        }),
      );

      expect(
        within(rowOf('consent')).queryByRole('button', { name: /^Open the session/ }),
      ).toBeNull();
    });
  });

  it('draws no model and no provider mark on a row, the room carries them', async () => {
    await renderList();

    expect(within(rowOf('consent')).queryByRole('img', { name: /messages?$/ })).toBeNull();
    expect(rowOf('consent').querySelectorAll('svg')).toHaveLength(0);
  });
});

describe('ChatList initial read states', () => {
  it('shows three loading rows before data arrives, then keeps the loaded list', async () => {
    await renderList();
    const chats = useAppStore.getState().chatsByWorkspace[CHAT_WORKSPACE_ID] ?? [];
    act(() => useAppStore.setState({ chatsByWorkspace: {} }));
    expect(screen.getAllByRole('status', { name: 'Loading chats' })).toHaveLength(3);
    expect(screen.queryByText('No chats yet')).toBeNull();
    act(() => useAppStore.setState({ chatsByWorkspace: { [CHAT_WORKSPACE_ID]: chats } }));
    screen.getByRole('button', { name: 'Where is the consent step?' });
    expect(screen.queryByRole('status', { name: 'Loading chats' })).toBeNull();
  });

  it('leaves the empty first-run state and the New chat verb to the page and the sidebar', async () => {
    await renderList([]);
    expect(screen.queryByRole('button', { name: 'New chat' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'No chats yet' })).toBeNull();
    expect(screen.queryByRole('status', { name: 'Loading chats' })).toBeNull();
  });

  it('clears a filter with no matches and restores the list', async () => {
    await renderList();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search chats' }), {
      target: { value: 'missing-harborline' },
    });
    screen.getByText('No chats match this filter.');
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }));
    screen.getByRole('button', { name: 'Where is the consent step?' });
    expect(screen.queryByText('No chats match this filter.')).toBeNull();
  });

  it('shows a failure with Retry and Details instead of the first-time state', async () => {
    await renderList([]);
    act(() =>
      useAppStore.setState({
        chatsByWorkspace: {},
        chatLoadErrors: { [CHAT_WORKSPACE_ID]: 'Could not read the chat list' },
      }),
    );
    screen.getByRole('alert');
    screen.getByRole('button', { name: 'Retry' });
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    screen.getByText('Could not read the chat list');
    expect(screen.queryByText('No chats yet')).toBeNull();
  });

  describe('row keys', () => {
    const rowButton = (key: string): HTMLElement => {
      const button = rowOf(key).querySelector<HTMLElement>('[data-select-id]');
      if (button === null) {
        throw new Error(`No row button for ${key}`);
      }
      return button;
    };

    it('J and K walk the rows in the order on screen, then Enter opens the one in focus', async () => {
      const { onSelect } = await renderList();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await user.keyboard('j');
      expect(document.activeElement).toBe(rowButton('release'));
      await user.keyboard('j');
      expect(document.activeElement).toBe(rowButton('consent'));
      await user.keyboard('j');
      expect(document.activeElement).toBe(rowButton('changes'));
      await user.keyboard('k');
      expect(document.activeElement).toBe(rowButton('consent'));
      await user.keyboard('{Enter}');

      expect(onSelect).toHaveBeenCalledWith(chatIdOf({ key: 'consent' }));
    });

    it('stops at the last row and takes the arrows from a row in focus', async () => {
      await renderList();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      rowButton('flaky').focus();

      await user.keyboard('j');
      expect(document.activeElement).toBe(rowButton('flaky'));
      await user.keyboard('{ArrowUp}');
      expect(document.activeElement).toBe(rowButton('lunch'));
    });

    it('leaves the arrows to the page while no row has the focus', async () => {
      await renderList();

      const event = pressKey({ code: 'ArrowDown', target: document.body });

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(document.body);
    });

    it('sends the slash to the search field, from a layout that types it with shift', async () => {
      await renderList();

      const event = pressKey({ code: 'Digit7', key: '/', shift: true, target: document.body });

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: 'Search chats' }));
    });

    it('lets the letters type while the search field has the focus', async () => {
      await renderList();
      const field = screen.getByRole('searchbox', { name: 'Search chats' });
      field.focus();

      const event = pressKey({ code: 'KeyJ', target: field });

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(field);
    });
  });
});
