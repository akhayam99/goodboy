// @vitest-environment node
import { describe, expect, it } from 'vitest';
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

const WORKSPACE = 'ws-harborline' as WorkspaceId;
const AT = '2026-11-30T09:00:00.000Z' as IsoDateTime;

const THREAD: AskThread = {
  id: 'ask-payout-hold' as ChatId,
  workspaceId: WORKSPACE,
  sessionId: 'session-payout-hold' as SessionId,
  title: 'Where does notify-relay retry?',
  provider: 'anthropic',
  model: 'sonnet-5.5',
  effort: null,
  lastActivityAt: AT,
  createdAt: AT,
  messageCount: 0,
};

const QUESTION: ChatMessage = {
  id: 'ask-payout-hold-question' as ChatMessageId,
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
