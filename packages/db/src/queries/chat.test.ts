import { describe, expect, it } from 'vitest';
import type {
  Chat,
  ChatAttachmentId,
  ChatId,
  ChatMessage,
  ChatMessageId,
  ChatSessionLink,
  ChatSessionLinkId,
  IsoDateTime,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  deleteChats,
  finishChatMessage,
  insertChat,
  insertChatMessage,
  insertChatSessionLink,
  listChatMessages,
  listChatSessionLinks,
  listChats,
  renameChat,
  setChatModel,
  setChatPinned,
  setChatsArchived,
  settleStreamingChatMessages,
} from './chat';

const WORKSPACE = 'harborline' as WorkspaceId;
const CONSENT = 'chat-consent' as ChatId;
const RETRY = 'chat-retry' as ChatId;
const MONDAY = '2026-09-21T09:00:00.000Z' as IsoDateTime;
const TUESDAY = '2026-09-22T09:00:00.000Z' as IsoDateTime;
const WEDNESDAY = '2026-09-23T09:00:00.000Z' as IsoDateTime;

const chat = (patch: Partial<Chat>): Chat => ({
  id: CONSENT,
  workspaceId: WORKSPACE,
  title: 'Where is the consent step defined?',
  provider: 'anthropic',
  model: 'sonnet',
  effort: null,
  pinnedAt: null,
  archivedAt: null,
  lastActivityAt: MONDAY,
  createdAt: MONDAY,
  updatedAt: MONDAY,
  ...patch,
});

const message = (patch: Partial<ChatMessage>): ChatMessage => ({
  id: 'message-1' as ChatMessageId,
  chatId: CONSENT,
  role: 'user',
  content: 'Where is the consent step defined?',
  status: 'done',
  reads: [],
  error: null,
  provider: null,
  model: null,
  effort: null,
  route: null,
  attachments: [],
  createdAt: MONDAY,
  updatedAt: MONDAY,
  ...patch,
});

const link = (patch: Partial<ChatSessionLink>): ChatSessionLink => ({
  id: 'link-1' as ChatSessionLinkId,
  chatId: CONSENT,
  sessionId: 'session-1' as SessionId,
  messageId: 'message-1' as ChatMessageId,
  kind: 'new',
  createdAt: MONDAY,
  ...patch,
});

const seed = async () => {
  const db = await makeMigratedTestDatabase();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
     VALUES ('harborline', 'Harborline', 'harborline', 1, 1)`,
  );
  return db;
};

const screenshot = (position: number) => ({
  id: `image-${position}` as ChatAttachmentId,
  chatId: CONSENT,
  messageId: 'message-1' as ChatMessageId,
  position,
  fileName: `checkout-502-${position}.png`,
  mimeType: 'image/png',
  byteSize: 2048 + position,
  createdAt: MONDAY,
});

describe('chat message attachments', () => {
  it('reads the images of a message back in order after a reload', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChatMessage({
      db,
      message: message({ attachments: [screenshot(1), screenshot(0)] }),
    });
    await insertChatMessage({
      db,
      message: message({
        id: 'message-2' as ChatMessageId,
        role: 'assistant',
        content: 'The 502 comes from notify-relay.',
      }),
    });

    const [asked, answered] = await listChatMessages({ db, chatId: CONSENT });
    expect(asked?.attachments.map((attachment) => attachment.fileName)).toEqual([
      'checkout-502-0.png',
      'checkout-502-1.png',
    ]);
    expect(asked?.attachments[1]).toEqual(screenshot(1));
    expect(answered?.attachments).toEqual([]);
  });

  it('writes the message and its images together or not at all', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await expect(
      insertChatMessage({
        db,
        message: message({ attachments: [{ ...screenshot(0), mimeType: 'application/pdf' }] }),
      }),
    ).rejects.toThrow();
    expect(await listChatMessages({ db, chatId: CONSENT })).toEqual([]);
  });
});

describe('chats', () => {
  it('lists the workspace chats by last activity and leaves archived ones out', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChat({
      db,
      chat: chat({
        id: RETRY,
        title: 'Why does notify-relay retry twice?',
        lastActivityAt: TUESDAY,
      }),
    });

    expect((await listChats({ db, workspaceId: WORKSPACE })).map((entry) => entry.id)).toEqual([
      RETRY,
      CONSENT,
    ]);

    await setChatsArchived({ db, chatIds: [RETRY], archivedAt: WEDNESDAY, now: WEDNESDAY });
    const active = await listChats({ db, workspaceId: WORKSPACE });
    expect(active.map((entry) => entry.id)).toEqual([CONSENT]);
    const all = await listChats({ db, workspaceId: WORKSPACE, includeArchived: true });
    expect(all.find((entry) => entry.id === RETRY)?.archivedAt).toBe(WEDNESDAY);

    await setChatsArchived({ db, chatIds: [RETRY], archivedAt: null, now: WEDNESDAY });
    expect(await listChats({ db, workspaceId: WORKSPACE })).toHaveLength(2);
  });

  it('bumps last activity on every message and previews the latest answer', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChatMessage({ db, message: message({ createdAt: TUESDAY, updatedAt: TUESDAY }) });
    await insertChatMessage({
      db,
      message: message({
        id: 'message-2' as ChatMessageId,
        role: 'assistant',
        content: '',
        status: 'streaming',
        createdAt: TUESDAY,
        updatedAt: TUESDAY,
      }),
    });

    const [streaming] = await listChats({ db, workspaceId: WORKSPACE });
    expect(streaming?.lastActivityAt).toBe(TUESDAY);
    expect(streaming?.preview).toBeNull();

    await finishChatMessage({
      db,
      message: message({
        id: 'message-2' as ChatMessageId,
        role: 'assistant',
        content: 'It lives in payments-api, in steps.ts at line 88.',
        status: 'done',
        reads: ['payments-api/src/questionnaire/steps.ts'],
        createdAt: TUESDAY,
        updatedAt: WEDNESDAY,
      }),
    });

    const [answered] = await listChats({ db, workspaceId: WORKSPACE });
    expect(answered?.lastActivityAt).toBe(WEDNESDAY);
    expect(answered?.preview).toBe('It lives in payments-api, in steps.ts at line 88.');

    const messages = await listChatMessages({ db, chatId: CONSENT });
    expect(messages.map((entry) => entry.role)).toEqual(['user', 'assistant']);
    expect(messages[1]?.reads).toEqual(['payments-api/src/questionnaire/steps.ts']);
    expect(messages[0]?.reads).toEqual([]);
  });

  it('renames, repins and switches the model of a chat', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });

    await renameChat({ db, chatId: CONSENT, title: 'Consent step', now: TUESDAY });
    await setChatPinned({ db, chatId: CONSENT, pinnedAt: TUESDAY, now: TUESDAY });
    await setChatModel({
      db,
      chatId: CONSENT,
      provider: 'codex',
      model: 'gpt-6',
      effort: 'high',
      now: TUESDAY,
    });

    const [updated] = await listChats({ db, workspaceId: WORKSPACE });
    expect(updated).toMatchObject({
      title: 'Consent step',
      pinnedAt: TUESDAY,
      provider: 'codex',
      model: 'gpt-6',
      effort: 'high',
      lastActivityAt: MONDAY,
    });
  });

  it('reads an answer stored with an unknown provider id as a generic agent', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChatMessage({ db, message: message({ role: 'assistant', provider: 'codex' }) });
    await db.execute('UPDATE chat_messages SET provider = ? WHERE id = ?', [
      'northwind-agent',
      'message-1',
    ]);

    const [read] = await listChatMessages({ db, chatId: CONSENT });
    expect(read).toMatchObject({ id: 'message-1', provider: 'acp' });
  });

  it('marks answers left streaming by a closed window as stopped', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChatMessage({
      db,
      message: message({ role: 'assistant', content: 'Half an answer', status: 'streaming' }),
    });

    expect(await settleStreamingChatMessages({ db, now: TUESDAY })).toBe(1);
    const [settled] = await listChatMessages({ db, chatId: CONSENT });
    expect(settled?.status).toBe('stopped');
    expect(settled?.content).toBe('Half an answer');
  });

  it('drops the chat and its messages with the workspace', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChatMessage({ db, message: message({}) });

    await db.execute("DELETE FROM workspaces WHERE id = 'harborline'");

    expect(await listChats({ db, workspaceId: WORKSPACE, includeArchived: true })).toEqual([]);
    expect(await listChatMessages({ db, chatId: CONSENT })).toEqual([]);
  });

  it('stores the model and effort that produced each answer and lists the models used, oldest first', async () => {
    const db = await seed();
    await insertChat({ db, chat: chat({}) });
    await insertChat({
      db,
      chat: chat({ id: RETRY, title: 'Why does notify-relay retry twice?' }),
    });
    const answer = (patch: Partial<ChatMessage>): ChatMessage =>
      message({ role: 'assistant', content: 'Answer', ...patch });
    await insertChatMessage({
      db,
      message: answer({
        id: 'a1' as ChatMessageId,
        provider: 'anthropic',
        model: 'sonnet',
        effort: 'medium',
        createdAt: MONDAY,
      }),
    });
    await insertChatMessage({
      db,
      message: answer({
        id: 'a2' as ChatMessageId,
        provider: 'codex',
        model: 'gpt-6',
        effort: 'high',
        createdAt: TUESDAY,
      }),
    });
    await insertChatMessage({
      db,
      message: answer({
        id: 'a3' as ChatMessageId,
        provider: 'anthropic',
        model: 'sonnet',
        effort: 'low',
        createdAt: WEDNESDAY,
      }),
    });
    await insertChatMessage({
      db,
      message: message({ id: 'q1' as ChatMessageId, createdAt: MONDAY }),
    });

    const chats = await listChats({ db, workspaceId: WORKSPACE });
    expect(chats.find((entry) => entry.id === CONSENT)?.modelsUsed).toEqual([
      { provider: 'anthropic', model: 'sonnet' },
      { provider: 'codex', model: 'gpt-6' },
    ]);
    expect(chats.find((entry) => entry.id === RETRY)?.modelsUsed).toEqual([]);
    expect(chats.find((entry) => entry.id === CONSENT)?.messageCount).toBe(4);
    expect(chats.find((entry) => entry.id === RETRY)?.messageCount).toBe(0);

    await finishChatMessage({
      db,
      message: answer({
        id: 'a3' as ChatMessageId,
        provider: 'codex',
        model: 'gpt-6',
        effort: 'xhigh',
        createdAt: WEDNESDAY,
        updatedAt: WEDNESDAY,
      }),
    });
    const stored = await listChatMessages({ db, chatId: CONSENT });
    expect(stored.map((entry) => [entry.provider, entry.model, entry.effort])).toEqual([
      ['anthropic', 'sonnet', 'medium'],
      [null, null, null],
      ['codex', 'gpt-6', 'high'],
      ['codex', 'gpt-6', 'xhigh'],
    ]);
  });

  it('deletes chats with their messages and links and leaves the sessions', async () => {
    const db = await seed();
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session-1', 'harborline', 'Fix rounding', 'idle', 1, 1)",
    );
    await insertChat({ db, chat: chat({}) });
    await insertChat({ db, chat: chat({ id: RETRY }) });
    await insertChatMessage({ db, message: message({}) });
    await insertChatSessionLink({ db, link: link({}) });

    await deleteChats({ db, chatIds: [] });
    expect(await listChats({ db, workspaceId: WORKSPACE })).toHaveLength(2);

    await deleteChats({ db, chatIds: [CONSENT] });

    expect((await listChats({ db, workspaceId: WORKSPACE })).map((entry) => entry.id)).toEqual([
      RETRY,
    ]);
    expect(await listChatMessages({ db, chatId: CONSENT })).toEqual([]);
    expect(await listChatSessionLinks({ db, workspaceId: WORKSPACE })).toEqual([]);
    expect(await db.select('SELECT id FROM sessions')).toHaveLength(1);
  });

  it('saves chat to session links and lists them per workspace, oldest first', async () => {
    const db = await seed();
    await db.execute(
      `INSERT INTO workspaces (id, name, slug, created_at, updated_at)
       VALUES ('northwind', 'Northwind', 'northwind', 1, 1)`,
    );
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES
       ('session-1', 'harborline', 'Fix rounding', 'idle', 1, 1),
       ('session-2', 'harborline', 'Consent again', 'idle', 1, 1),
       ('session-3', 'northwind', 'Other', 'idle', 1, 1)`,
    );
    await insertChat({ db, chat: chat({}) });
    await insertChat({
      db,
      chat: chat({ id: 'chat-other' as ChatId, workspaceId: 'northwind' as WorkspaceId }),
    });
    await insertChatSessionLink({
      db,
      link: link({
        id: 'link-2' as ChatSessionLinkId,
        sessionId: 'session-2' as SessionId,
        createdAt: TUESDAY,
      }),
    });
    await insertChatSessionLink({ db, link: link({}) });
    await insertChatSessionLink({
      db,
      link: link({
        id: 'link-3' as ChatSessionLinkId,
        chatId: 'chat-other' as ChatId,
        sessionId: 'session-3' as SessionId,
      }),
    });

    const links = await listChatSessionLinks({ db, workspaceId: WORKSPACE });
    expect(links.map((entry) => [entry.id, entry.sessionId, entry.kind, entry.messageId])).toEqual([
      ['link-1', 'session-1', 'new', 'message-1'],
      ['link-2', 'session-2', 'new', 'message-1'],
    ]);
  });
});
