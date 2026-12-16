import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { chatCommand } from './chatCommand';
import { CHAT_RENAME } from './chatRename';
import { CHAT_SEND } from './chatSend';

const CHAT_NEW: AnyVoiceCommand = commandFromStoreWrite<Record<never, never>>({
  command: {
    id: 'chat.new',
    area: 'chats',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['nuova chat', 'apri una chat nuova'],
      en: ['new chat', 'start a new chat'],
      es: ['nuevo chat'],
      fr: ['nouveau chat'],
      de: ['neuer Chat'],
    },
    pre: ({ state }) =>
      state.currentWorkspaceId === null ? { reason: 'Open a workspace first.' } : null,
    describe: () => 'Open a new chat',
    run: async ({ env }) => {
      env.getState().navigate({ studio: { kind: 'chat', chatId: null }, mode: 'replace' });
      return { isOk: true, touched: [] };
    },
  },
});

export const CHAT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  CHAT_NEW,
  CHAT_SEND,
  CHAT_RENAME,
  chatCommand({
    id: 'chat.pin',
    verb: 'Pin',
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'chat.unpin' },
    restoredText: 'Chat unpinned again',
    hasInverse: true,
    phrases: {
      it: ['fissa questa chat', 'metti la chat in alto'],
      en: ['pin this chat', 'pin the chat'],
      es: ['fija este chat'],
      fr: ['épingle ce chat'],
      de: ['hefte diesen Chat an'],
    },
    refuse: ({ chat }) => (chat.pinnedAt === null ? null : 'That chat is already pinned.'),
    write: ({ chat, env }) => env.getState().pinChat({ chatId: chat.id, isPinned: true }),
  }),
  chatCommand({
    id: 'chat.unpin',
    verb: 'Unpin',
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'chat.pin' },
    restoredText: 'Chat pinned again',
    hasInverse: true,
    phrases: {
      it: ['togli la chat dai fissati', 'sblocca la chat in alto'],
      en: ['unpin this chat', 'unpin the chat'],
      es: ['desfija este chat'],
      fr: ['désépingle ce chat'],
      de: ['löse diesen Chat'],
    },
    refuse: ({ chat }) => (chat.pinnedAt === null ? "That chat isn't pinned." : null),
    write: ({ chat, env }) => env.getState().pinChat({ chatId: chat.id, isPinned: false }),
  }),
  chatCommand({
    id: 'chat.markRead',
    verb: 'Mark as read',
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'chat.markUnread' },
    restoredText: 'Chat unread again',
    hasInverse: true,
    phrases: {
      it: ['segna la chat come letta', 'chat letta'],
      en: ['mark the chat as read', 'mark this chat read'],
      es: ['marca el chat como leído'],
      fr: ['marque le chat comme lu'],
      de: ['markiere den Chat als gelesen'],
    },
    refuse: ({ chat, state }) =>
      state.unreadChatIds.includes(chat.id) ? null : 'That chat is read.',
    write: async ({ chat, env }) => env.getState().markChatRead({ chatId: chat.id }),
  }),
  chatCommand({
    id: 'chat.markUnread',
    verb: 'Mark as unread',
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'chat.markRead' },
    restoredText: 'Chat read again',
    hasInverse: true,
    phrases: {
      it: ['segna la chat come non letta', 'chat da leggere'],
      en: ['mark the chat as unread', 'mark this chat unread'],
      es: ['marca el chat como no leído'],
      fr: ['marque le chat comme non lu'],
      de: ['markiere den Chat als ungelesen'],
    },
    refuse: ({ chat, state }) =>
      state.unreadChatIds.includes(chat.id) ? 'That chat is unread.' : null,
    write: async ({ chat, env }) => env.getState().markChatUnread({ chatId: chat.id }),
  }),
  chatCommand({
    id: 'chat.archive',
    verb: 'Archive',
    effect: 'write',
    risk: 'reversible',
    undo: 'toast',
    restoredText: 'Chat restored',
    phrases: {
      it: ['archivia questa chat', 'metti via la chat'],
      en: ['archive this chat', 'archive the chat'],
      es: ['archiva este chat'],
      fr: ['archive ce chat'],
      de: ['archiviere diesen Chat'],
    },
    refuse: () => null,
    write: async ({ chat, env }) => {
      const state = env.getState();
      const workspaceId = chat.workspaceId;
      await state.archiveChats({ workspaceId, chatIds: [chat.id] });
      state.undoable({
        isSilent: true,
        message: 'Chat archived',
        conflictMessage: 'Nothing changed. The chat is no longer archived.',
        isCurrent: () =>
          (env.getState().archivedChatsByWorkspace[workspaceId] ?? []).some(
            (archived) => archived.id === chat.id,
          ),
        undo: async () => {
          await env.getState().restoreChats({ workspaceId, chatIds: [chat.id] });
          return true;
        },
      });
    },
  }),
  chatCommand({
    id: 'chat.delete',
    verb: 'Delete',
    effect: 'delete',
    risk: 'confirm',
    undo: 'none',
    phrases: {
      it: ['cancella questa chat', 'elimina la chat'],
      en: ['delete this chat', 'delete the chat'],
      es: ['borra este chat'],
      fr: ['supprime ce chat'],
      de: ['lösche diesen Chat'],
    },
    refuse: () => null,
    write: ({ chat, env }) =>
      env.getState().deleteChats({ workspaceId: chat.workspaceId, chatIds: [chat.id] }),
  }),
];
