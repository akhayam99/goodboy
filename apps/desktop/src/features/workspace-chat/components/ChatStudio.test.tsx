// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

const { holder } = vi.hoisted(() => {
  const box: { backend: ChatBackend | null } = { backend: null };
  return { holder: box };
});

vi.mock('../activeChatBackend', () => ({
  activeChatBackend: new Proxy(
    {},
    {
      get: (_target, key) =>
        holder.backend === null ? undefined : Reflect.get(holder.backend, key),
    },
  ),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ChatId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import { innerColumnStore } from '@goodboy/ui';
import {
  CHAT_WORKSPACE_ID,
  chatIdOf,
  newChatBackend,
  seedChats,
  type ChatSeed,
} from '../../../__tests__/helpers/chatListFixtures';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import { ToastProvider } from '../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { registerShortcut } from '../../../shared/keyboard/dispatcher';
import { currentPlatform } from '../../../shared/platform';
import { selectChatDoor } from '../../../store/slices/chat-last-open/selectChatDoor';
import type { ChatBackend } from '../chatBackend';
import { ChatStudio } from './ChatStudio';

const MINUTE = 60_000;

const SEEDS: ReadonlyArray<ChatSeed> = [
  { key: 'consent', title: 'Where is the consent step?', ageMs: MINUTE },
  { key: 'refund', title: 'Refund idempotency options', ageMs: 2 * MINUTE },
  { key: 'changes', title: 'What changed in payments-api', ageMs: 3 * MINUTE },
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const Host = () => {
  const studio = useAppStore((state) => state.appStudio);
  if (studio?.kind !== 'chat') {
    return <p>Board</p>;
  }
  return (
    <ToastProvider>
      <ObjectMenuProvider>
        <ChatStudio
          workspaceId={CHAT_WORKSPACE_ID}
          chatId={studio.chatId}
          onClose={() => useAppStore.getState().closeStudio()}
        />
      </ObjectMenuProvider>
    </ToastProvider>
  );
};

const openedChat = (): ChatId | null => {
  const studio = useAppStore.getState().appStudio;
  return studio?.kind === 'chat' ? studio.chatId : null;
};

const pressChatDoor = async (): Promise<void> => {
  await act(async () => {
    useAppStore.getState().navigate({
      studio: { kind: 'chat', chatId: selectChatDoor({ state: useAppStore.getState() }) },
    });
  });
};

const leaveForBoard = async (): Promise<void> => {
  await act(async () => {
    useAppStore.getState().closeStudio();
  });
  expect(screen.getByText('Board')).toBeDefined();
};

const renderStudio = async () => {
  holder.backend = newChatBackend();
  await seedChats({ backend: holder.backend, seeds: SEEDS });
  useAppStore.setState({ currentWorkspaceId: CHAT_WORKSPACE_ID });
  await useAppStore.getState().loadChats({ workspaceId: CHAT_WORKSPACE_ID });
  render(<Host />);
  await pressChatDoor();
};

const rowButton = (title: string): HTMLElement => screen.getByRole('button', { name: title });

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    unreadChatIds: [],
    chatStreams: {},
    chatLinks: {},
    workspaces: [aWorkspace({ id: CHAT_WORKSPACE_ID, name: 'Harborline' })],
  });
});

afterEach(cleanup);

const renderEmptyStudio = async () => {
  holder.backend = newChatBackend();
  useAppStore.setState({ currentWorkspaceId: CHAT_WORKSPACE_ID });
  await useAppStore.getState().loadChats({ workspaceId: CHAT_WORKSPACE_ID });
  render(<Host />);
  await pressChatDoor();
};

describe('the chat list fold', () => {
  it('folds and unfolds the chat list as the page inner column, and remembers it', async () => {
    await renderStudio();
    expect(screen.getByRole('complementary', { name: 'Chat list' })).toBeDefined();
    expect(innerColumnStore.current()?.id).toBe('chat');

    act(() => {
      innerColumnStore.toggleCurrent();
    });

    expect(screen.queryByRole('complementary', { name: 'Chat list' })).toBeNull();
    expect(localStorage.getItem('goodboy:studio-rail-folded:chat:v1')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Show chat list' }));

    expect(screen.getByRole('complementary', { name: 'Chat list' })).toBeDefined();
    expect(localStorage.getItem('goodboy:studio-rail-folded:chat:v1')).toBe('0');
  });
});

type ActivationParams = {
  readonly isActive: boolean;
};

const withUserActivation = ({ isActive }: ActivationParams): void => {
  Object.defineProperty(navigator, 'userActivation', {
    value: { isActive, hasBeenActive: isActive },
    configurable: true,
  });
};

afterEach(() => {
  Reflect.deleteProperty(navigator, 'userActivation');
});

const composer = (): HTMLElement => screen.getByPlaceholderText('Ask about Harborline');

describe('the Chat first visit', () => {
  it('opens the new chat room at once, with no rail and no button in front of it', async () => {
    await renderEmptyStudio();

    await waitFor(() => expect(composer()).toBeDefined());
    expect(screen.queryByRole('heading', { name: 'No chats yet' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: 'Chat list' })).toBeNull();
    expect(openedChat()).toBeNull();
  });

  it('offers Add project when the workspace has no project', async () => {
    await renderEmptyStudio();

    expect(await screen.findByRole('button', { name: 'Add project' })).toBeDefined();
  });

  it('puts the cursor in the message box when you open Chat yourself', async () => {
    withUserActivation({ isActive: true });
    await renderEmptyStudio();

    await waitFor(() => expect(document.activeElement).toBe(composer()));
  });

  it('leaves the focus alone when the app brings Chat back at launch', async () => {
    withUserActivation({ isActive: false });
    await renderEmptyStudio();

    await waitFor(() => expect(composer()).toBeDefined());
    expect(document.activeElement).not.toBe(composer());
  });

  it('keeps the rail when a chat exists', async () => {
    await renderStudio();

    expect(screen.getByRole('complementary', { name: 'Chat list' })).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'No chats yet' })).toBeNull();
  });
});

describe('the Chat door', () => {
  it('opens the most recent chat when none was open before', async () => {
    await renderStudio();

    expect(openedChat()).toBe(chatIdOf({ key: 'consent' }));
  });

  it('comes back to the chat that was open after a visit to the Board', async () => {
    await renderStudio();
    fireEvent.click(rowButton('Refund idempotency options'));
    expect(openedChat()).toBe(chatIdOf({ key: 'refund' }));

    await leaveForBoard();
    await pressChatDoor();

    expect(openedChat()).toBe(chatIdOf({ key: 'refund' }));
  });

  it('lands on the chat below after the open one is archived, then on the one above', async () => {
    await renderStudio();
    fireEvent.click(rowButton('Refund idempotency options'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Refund idempotency options' }));

    fireEvent.click(
      within(screen.getByRole('toolbar')).getByRole('button', { name: 'Archive 1 chat' }),
    );

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'changes' })));

    fireEvent.contextMenu(rowButton('What changed in payments-api'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Archive' }));

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'consent' })));
  });

  it('puts the chat and the selection back on Undo', async () => {
    await renderStudio();
    fireEvent.click(rowButton('Refund idempotency options'));
    fireEvent.contextMenu(rowButton('Refund idempotency options'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Archive' }));
    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'changes' })));

    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'refund' })));
    expect(rowButton('Refund idempotency options')).toBeDefined();
  });

  it('archives from the header with the same Undo toast and the same next chat', async () => {
    await renderStudio();
    fireEvent.click(rowButton('Refund idempotency options'));

    fireEvent.click(screen.getByRole('button', { name: 'Chat actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Archive' }));

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'changes' })));
    await act(async () => {
      await useAppStore.getState().undoLastOperation();
    });

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'refund' })));
  });

  it('opens a new chat from New chat in the Chat header, which the new chat page leaves out', async () => {
    await renderStudio();
    expect(openedChat()).toBe(chatIdOf({ key: 'consent' }));

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));

    expect(openedChat()).toBeNull();
    expect(screen.queryByRole('button', { name: 'New chat' })).toBeNull();
  });

  it('opens a new chat from the store request, then leaving and coming back', async () => {
    await renderStudio();
    expect(openedChat()).toBe(chatIdOf({ key: 'consent' }));

    act(() => useAppStore.getState().amendStudio({ studio: { kind: 'chat', chatId: null } }));
    expect(openedChat()).toBeNull();

    await leaveForBoard();
    await pressChatDoor();

    expect(openedChat()).toBeNull();
  });

  it('falls back to the most recent chat when the remembered one is gone', async () => {
    await renderStudio();
    fireEvent.click(rowButton('What changed in payments-api'));
    await leaveForBoard();

    await act(async () => {
      await useAppStore.getState().loadChats({ workspaceId: CHAT_WORKSPACE_ID });
      useAppStore.setState({
        chatsByWorkspace: {
          [CHAT_WORKSPACE_ID]: (
            useAppStore.getState().chatsByWorkspace[CHAT_WORKSPACE_ID] ?? []
          ).filter((chat) => chat.id !== chatIdOf({ key: 'changes' })),
        },
      });
    });
    await pressChatDoor();

    expect(openedChat()).toBe(chatIdOf({ key: 'consent' }));
  });
});

describe('the Chat page new chat chord', () => {
  it('starts a new chat and never a new session', async () => {
    await renderStudio();
    const newSession = vi.fn();
    const stop = registerShortcut('session.new', newSession);
    expect(openedChat()).not.toBeNull();
    const isMac = currentPlatform() === 'darwin';

    act(() => {
      fireEvent.keyDown(document.body, { code: 'KeyN', metaKey: isMac, ctrlKey: !isMac });
    });
    stop();

    expect(openedChat()).toBeNull();
    expect(newSession).not.toHaveBeenCalled();
  });

  it('keeps the new chat room and no rail on the first visit', async () => {
    await renderEmptyStudio();
    await waitFor(() => expect(composer()).toBeDefined());
    const isMac = currentPlatform() === 'darwin';

    act(() => {
      fireEvent.keyDown(document.body, { code: 'KeyN', metaKey: isMac, ctrlKey: !isMac });
    });

    expect(openedChat()).toBeNull();
    expect(composer()).toBeDefined();
    expect(screen.queryByRole('complementary', { name: 'Chat list' })).toBeNull();
  });

  it('gives the chord back to new session once the page is left', async () => {
    await renderStudio();
    await leaveForBoard();
    const newSession = vi.fn();
    const stop = registerShortcut('session.new', newSession);
    const isMac = currentPlatform() === 'darwin';

    act(() => {
      fireEvent.keyDown(document.body, { code: 'KeyN', metaKey: isMac, ctrlKey: !isMac });
    });
    stop();

    expect(newSession).toHaveBeenCalledTimes(1);
  });
});

describe('archived chats in the studio band', () => {
  const ARCHIVED_SEEDS: ReadonlyArray<ChatSeed> = [
    ...SEEDS,
    { key: 'invoice', title: 'Northwind invoice export', ageMs: 4 * MINUTE, isArchived: true },
  ];

  const openArchived = async (): Promise<void> => {
    holder.backend = newChatBackend();
    await seedChats({ backend: holder.backend, seeds: ARCHIVED_SEEDS });
    useAppStore.setState({ currentWorkspaceId: CHAT_WORKSPACE_ID });
    await useAppStore.getState().loadChats({ workspaceId: CHAT_WORKSPACE_ID });
    render(<Host />);
    await pressChatDoor();
    fireEvent.click(await screen.findByRole('button', { name: /Archived 1/ }));
  };

  it('names the archived list in the band and its Chat crumb returns to the list', async () => {
    await openArchived();

    const trail = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(trail).getByText('Archived')).toBeDefined();
    fireEvent.click(within(trail).getByRole('button', { name: 'Chat' }));

    expect(screen.getByRole('searchbox', { name: 'Search chats' })).toBeDefined();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
  });

  const openArchivedTrio = async (): Promise<void> => {
    holder.backend = newChatBackend();
    await seedChats({
      backend: holder.backend,
      seeds: [
        ...ARCHIVED_SEEDS,
        { key: 'ledger', title: 'ledger-core retention', ageMs: 5 * MINUTE, isArchived: true },
        { key: 'relay', title: 'notify-relay backoff', ageMs: 6 * MINUTE, isArchived: true },
      ],
    });
    useAppStore.setState({ currentWorkspaceId: CHAT_WORKSPACE_ID });
    await useAppStore.getState().loadChats({ workspaceId: CHAT_WORKSPACE_ID });
    render(<Host />);
    await pressChatDoor();
    fireEvent.click(await screen.findByRole('button', { name: /Archived 3/ }));
    fireEvent.click(rowButton('ledger-core retention'));
    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'ledger' })));
  };

  it('lands on the archived chat below after the open archived one is deleted from its row', async () => {
    await openArchivedTrio();

    fireEvent.click(screen.getByRole('button', { name: 'Delete ledger-core retention' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete chat' }),
    );

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'relay' })));
  });

  it('lands on the archived chat below after the open archived one is deleted from the header', async () => {
    await openArchivedTrio();

    fireEvent.click(screen.getByRole('button', { name: 'Chat actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(openedChat()).toBe(chatIdOf({ key: 'relay' })));
  });

  it('still closes the studio on Esc from the archived list', async () => {
    await openArchived();

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });

    await waitFor(() => expect(screen.getByText('Board')).toBeDefined());
  });
});
