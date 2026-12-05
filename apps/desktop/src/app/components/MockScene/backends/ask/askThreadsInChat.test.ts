// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId } from '@goodboy/types';
import type {
  AskThread,
  ChatId,
  ChatMessage,
  ChatMessageId,
  IsoDateTime,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import { createMemoryAskBackend } from '../../../../../test/createMemoryAskBackend';
import { createMemoryChatBackend } from '../../../../../test/createMemoryChatBackend';
import { mockAskResponder } from './mockAskResponder';
import { mockChatResponder } from '../chat/mockChatResponder';
import { askThreadsInChat } from './askThreadsInChat';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const AT = brandId<IsoDateTime>({ value: '2026-11-30T09:00:00.000Z' });

const THREAD: AskThread = {
  id: brandId<ChatId>({ value: 'ask-payout-hold' }),
  workspaceId: WORKSPACE,
  sessionId: brandId<SessionId>({ value: 'session-payout-hold' }),
  title: 'Where does notify-relay retry?',
  provider: 'anthropic',
  model: 'sonnet-5.5',
  effort: null,
  lastActivityAt: AT,
  createdAt: AT,
  messageCount: 0,
};

const QUESTION: ChatMessage = {
  id: brandId<ChatMessageId>({ value: 'ask-payout-hold-question' }),
  chatId: THREAD.id,
  role: 'user',
  content: 'Where does notify-relay retry?',
  status: 'done',
  reads: [],
  attachments: [],
  error: null,
  provider: null,
  model: null,
  effort: null,
  route: null,
  createdAt: AT,
  updatedAt: AT,
};

describe('the mock runtime keeps Ask and Chat in one store', () => {
  it('lists an Ask thread in the Chat list with every message', async () => {
    const chat = createMemoryChatBackend({ respond: mockChatResponder });
    const ask = askThreadsInChat({
      ask: createMemoryAskBackend({ respond: mockAskResponder }),
      chat,
    });

    await ask.insertThread({ thread: THREAD });
    await ask.insertMessage({ message: QUESTION });

    const chats = await chat.listChats({ workspaceId: WORKSPACE });
    expect(chats.map((entry) => entry.title)).toEqual(['Where does notify-relay retry?']);
    expect(await chat.listMessages({ chatId: THREAD.id })).toEqual([QUESTION]);
    expect(await ask.listThreads({ sessionId: THREAD.sessionId })).toHaveLength(1);
  });
});
