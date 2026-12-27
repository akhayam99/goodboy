import { formatError } from '@goodboy/ui';
import type {
  AskThread,
  ChatId,
  ChatMessage,
  ChatMessageId,
  IsoDateTime,
  ProviderRunId,
  SessionId,
} from '@goodboy/types';
import { addReplyRead } from '../../../features/conversation/addReplyRead';
import { appendReplyText } from '../../../features/conversation/appendReplyText';
import { draftChatMessage } from '../../../features/conversation/draftChatMessage';
import { settleChatReply } from '../../../features/conversation/settleChatReply';
import { STOPPED_BEFORE_LAUNCH } from '../../../features/conversation/stoppedBeforeLaunch';
import { isoNow } from '@goodboy/types/helpers';
import { liveTextRegistry } from '../../../features/chat/reveal/liveTextRegistry';
import { revealPacer } from '../../../features/chat/reveal/revealPacer';
import { activeAskBackend } from '../../../features/session/ask/activeAskBackend';
import { buildAskPack } from '../../../features/session/ask/buildAskPack';
import { buildAskSystemPrompt } from '../../../features/session/ask/buildAskSystemPrompt';
import { buildAskTurnPrompt } from '../../../features/session/ask/buildAskTurnPrompt';
import { collectAskPackInput } from '../../../features/session/ask/collectAskPackInput';
import { stabilizeAskAnswer } from '../../../features/session/ask/parseAskAnswer';
import type { ChatTurnOutcome } from '../../../features/conversation/chatTurnOutcome';
import { loadPreferredLanguage } from '../settings/loadPreferredLanguage';
import { chatTitleFromQuestion } from '../chats/chatTitleFromQuestion';
import { sessionById } from '../sessions/sessionIndex';
import { runRouteOf } from '../../../features/providers/runRouteOf';
import { accountOf } from '../providers/accountOf';
import { learnFromRefusedChat } from '../providers/learnFromRefusedChat';
import { askRoutingOf } from './askRoutingOf';
import { settleAskRoutingWrite } from './askRoutingWrites';
import { advanceAskThread } from './askThreadOrder';
import { isAskStreaming } from './isAskStreaming';
import { recordAskUsage } from './recordAskUsage';
import type { GetFn, AskOnThreadParams, SetFn } from './types';

type PatchParams = {
  readonly set: SetFn;
  readonly threadId: ChatId;
  readonly messageId: ChatMessageId;
  readonly update: (message: ChatMessage) => ChatMessage;
};

const patchMessage = ({ set, threadId, messageId, update }: PatchParams): void =>
  set((state) => ({
    askMessages: {
      ...state.askMessages,
      [threadId]: (state.askMessages[threadId] ?? []).map((message) =>
        message.id === messageId ? update(message) : message,
      ),
    },
  }));

type EnsureParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly threadId: ChatId | null;
  readonly question: string;
  readonly at: IsoDateTime;
};

const ensureThread = async ({
  set,
  get,
  sessionId,
  threadId: currentId,
  question,
  at,
}: EnsureParams): Promise<AskThread | null> => {
  const state = get();
  const current = (state.askThreads[sessionId] ?? []).find((thread) => thread.id === currentId);
  if (current !== undefined) {
    return current;
  }
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined) {
    return null;
  }
  const routing = askRoutingOf({ state, sessionId, threadId: currentId });
  const thread: AskThread = {
    id: crypto.randomUUID() as ChatId,
    workspaceId: session.workspaceId,
    sessionId,
    title: chatTitleFromQuestion({ question }),
    provider: routing.provider,
    model: routing.model,
    effort: routing.effort,
    lastActivityAt: at,
    createdAt: at,
    messageCount: 0,
  };
  await activeAskBackend.insertThread({ thread });
  set((latest) => ({
    askThreads: {
      ...latest.askThreads,
      [sessionId]: [thread, ...(latest.askThreads[sessionId] ?? [])],
    },
    askThreadId:
      (latest.askThreadId[sessionId] ?? null) === currentId
        ? { ...latest.askThreadId, [sessionId]: thread.id }
        : latest.askThreadId,
    askMessages: { ...latest.askMessages, [thread.id]: [] },
  }));
  return thread;
};

type FinishParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly threadId: ChatId;
  readonly messageId: ChatMessageId;
  readonly outcome: ChatTurnOutcome;
};

const finishReply = async ({ set, get, threadId, messageId, outcome }: FinishParams) => {
  const isStopping = get().askStreams[threadId]?.isStopping === true;
  const current = (get().askMessages[threadId] ?? []).find((message) => message.id === messageId);
  if (current === undefined) {
    return;
  }
  const settled = settleChatReply({ reply: current, isStopping, outcome, at: isoNow() });
  if (settled.status !== 'done') {
    revealPacer.flushRun({ runId: messageId });
  }
  const finished: ChatMessage = {
    ...settled,
    content: stabilizeAskAnswer({
      text: current.content,
      handles: get().askHandles[messageId] ?? [],
    }),
  };
  set((state) => {
    const { [threadId]: _finished, ...streams } = state.askStreams;
    return { askStreams: streams };
  });
  patchMessage({ set, threadId, messageId, update: () => finished });
  await activeAskBackend.finishMessage({ message: finished });
};

const startingSessions = new Set<SessionId>();

export const sendAskQuestion =
  (set: SetFn, get: GetFn) =>
  async ({ sessionId, threadId, question, rightNow }: AskOnThreadParams): Promise<boolean> => {
    const text = question.trim();
    if (
      text === '' ||
      isAskStreaming({ state: get(), sessionId }) ||
      startingSessions.has(sessionId)
    ) {
      return false;
    }
    const at = isoNow();
    startingSessions.add(sessionId);
    const thread = await ensureThread({
      set,
      get,
      sessionId,
      threadId,
      question: text,
      at,
    }).finally(() => startingSessions.delete(sessionId));
    if (thread === null || isAskStreaming({ state: get(), sessionId })) {
      return false;
    }
    const routing = askRoutingOf({ state: get(), sessionId, threadId: thread.id });
    const history = get().askMessages[thread.id] ?? [];
    const asked = draftChatMessage({
      chatId: thread.id,
      role: 'user',
      content: text,
      status: 'done',
      at,
    });
    const reply = draftChatMessage({
      chatId: thread.id,
      role: 'assistant',
      content: '',
      status: 'streaming',
      at,
      provider: routing.provider,
      model: routing.model,
      effort: routing.effort,
      route: runRouteOf({ provider: routing.provider, model: routing.model }),
    });
    const runId = crypto.randomUUID() as ProviderRunId;
    const state = get();
    const input = collectAskPackInput({ state, sessionId, rightNow });
    const pack = buildAskPack(input);
    const mounts = state.sessionProjectMounts[sessionId] ?? [];
    const messages = [...history, asked, reply];
    set((latest) => ({
      askThreads: {
        ...latest.askThreads,
        [sessionId]: advanceAskThread({
          threads: latest.askThreads[sessionId] ?? [],
          threadId: thread.id,
          messages,
          at,
        }),
      },
      askMessages: { ...latest.askMessages, [thread.id]: messages },
      askHandles: { ...latest.askHandles, [reply.id]: pack.handles },
      askStreams: {
        ...latest.askStreams,
        [thread.id]: { runId, messageId: reply.id, isStopping: false },
      },
    }));
    const isStopping = (): boolean => get().askStreams[thread.id]?.isStopping === true;
    const account = accountOf({ state: get(), providerId: routing.provider });
    let outcome: ChatTurnOutcome = STOPPED_BEFORE_LAUNCH;
    try {
      await activeAskBackend.insertMessage({ message: asked });
      await activeAskBackend.insertMessage({ message: reply });
      if (isStopping()) {
        await finishReply({ set, get, threadId: thread.id, messageId: reply.id, outcome });
        return true;
      }
      await settleAskRoutingWrite({ sessionId }).catch((error: unknown) => {
        throw new Error(`Could not save the model choice. ${formatError(error)}`);
      });
      const preferred = await loadPreferredLanguage({ get, workspaceId: thread.workspaceId });
      outcome = await activeAskBackend.runTurn({
        request: {
          runId,
          threadId: thread.id,
          sessionId,
          provider: routing.provider,
          model: routing.model,
          effort: routing.effort,
          workingDir: mounts[0]?.worktreePath ?? '',
          prompt: buildAskTurnPrompt({ pack: pack.text, history, question: text }),
          systemPrompt: buildAskSystemPrompt({
            sessionTitle: input.title,
            hasWorktrees: mounts.length > 0,
            preferred,
          }),
          dossier: pack.files,
        },
        onText: (delta) => {
          liveTextRegistry.mark({ runId: reply.id });
          patchMessage({
            set,
            threadId: thread.id,
            messageId: reply.id,
            update: (message) => appendReplyText({ message, delta }),
          });
        },
        onRead: (path) =>
          patchMessage({
            set,
            threadId: thread.id,
            messageId: reply.id,
            update: (message) => addReplyRead({ message, path }),
          }),
        onUsage: (usage) => {
          void recordAskUsage({
            set,
            get,
            sessionId,
            messageId: reply.id,
            provider: routing.provider,
            model: routing.model,
            usage,
          }).catch(() => undefined);
        },
        onStarted: () => {
          if (!isStopping()) {
            return;
          }
          void activeAskBackend.cancelTurn({ runId });
        },
      });
    } catch (error) {
      outcome = { status: 'failed', error: formatError(error) };
    }
    learnFromRefusedChat({
      get,
      providerId: routing.provider,
      modelKey: routing.model,
      account,
      outcome,
    });
    await finishReply({ set, get, threadId: thread.id, messageId: reply.id, outcome });
    return true;
  };
