import { formatError } from '@goodboy/ui';
import type {
  ChatId,
  ChatMessage,
  ChatMessageAttachment,
  ChatMessageId,
  ProviderRunId,
} from '@goodboy/types';
import { addReplyRead } from '../../../features/conversation/addReplyRead';
import { appendReplyText } from '../../../features/conversation/appendReplyText';
import { draftChatMessage } from '../../../features/conversation/draftChatMessage';
import { settleChatReply } from '../../../features/conversation/settleChatReply';
import { STOPPED_BEFORE_LAUNCH } from '../../../features/conversation/stoppedBeforeLaunch';
import { isoNow } from '@goodboy/types/helpers';
import { liveTextRegistry } from '../../../features/chat/reveal/liveTextRegistry';
import { revealPacer } from '../../../features/chat/reveal/revealPacer';
import { activeChatBackend } from '../../../features/workspace-chat/activeChatBackend';
import type { ChatTurnOutcome } from '../../../features/conversation/chatTurnOutcome';
import { isQueued, withoutQueuedTurn } from '../chatQueue/queueEdits';
import { chatTitleFromQuestion, NEW_CHAT_TITLE } from './chatTitleFromQuestion';
import { findChat } from './findChat';
import { isChatImagesOn } from './isChatImagesOn';
import { isViewingChat } from './isViewingChat';
import { patchChatMessage } from './patchChatMessage';
import { patchChatSummary } from './patchChatSummary';
import { planChatTurn } from './planChatTurn';
import { saveChatImages } from './saveChatImages';
import { accountOf } from '../providers/accountOf';
import { learnFromRefusedChat } from '../providers/learnFromRefusedChat';
import { runRouteOf } from '../../../features/providers/runRouteOf';
import type { GetFn, SendChatMessageParams, SetFn } from './types';

const PREVIEW_LENGTH = 240;

const sendsInFlight = new Set<ChatId>();

const IMAGE_ONLY_QUESTION = 'Look at the attached images.';

type FinishParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly chatId: ChatId;
  readonly messageId: ChatMessageId;
  readonly outcome: ChatTurnOutcome;
};

const finishReply = async ({
  set,
  get,
  chatId,
  messageId,
  outcome,
}: FinishParams): Promise<ChatMessage['status'] | null> => {
  const isStopping = get().chatStreams[chatId]?.isStopping === true;
  const current = (get().chatMessages[chatId] ?? []).find((message) => message.id === messageId);
  if (current === undefined) {
    return null;
  }
  const at = isoNow();
  const finished = settleChatReply({ reply: current, isStopping, outcome, at });
  const status = finished.status;
  if (status !== 'done') {
    revealPacer.flushRun({ runId: messageId });
  }
  const known = findChat({ state: get(), chatId });
  set((state) => {
    const { [chatId]: _finishedStream, ...streams } = state.chatStreams;
    return {
      ...patchChatMessage({ state, chatId, messageId, update: () => finished }),
      ...patchChatSummary({
        state,
        chatId,
        patch: {
          lastActivityAt: at,
          updatedAt: at,
          ...(known !== null && { messageCount: known.messageCount + 2 }),
          ...(finished.content !== '' && { preview: finished.content.slice(0, PREVIEW_LENGTH) }),
        },
      }),
      chatStreams: streams,
    };
  });
  if (status !== 'stopped' && !isViewingChat({ state: get(), chatId })) {
    get().markChatUnread({ chatId });
  }
  await activeChatBackend.finishMessage({ message: finished });
  return status;
};

export const sendChatMessage =
  (set: SetFn, get: GetFn) =>
  async ({
    chatId,
    content,
    attachments = [],
    queuedId,
    onAccepted,
  }: SendChatMessageParams): Promise<boolean> => {
    const question = content.trim();
    const chat = findChat({ state: get(), chatId });
    const isImagesOn = isChatImagesOn({ state: get() });
    const wanted = isImagesOn ? attachments : [];
    if (
      (question === '' && wanted.length === 0) ||
      chat === null ||
      get().chatStreams[chatId] !== undefined ||
      sendsInFlight.has(chatId)
    ) {
      return false;
    }
    const at = isoNow();
    const runId = crypto.randomUUID() as ProviderRunId;
    const askedId = crypto.randomUUID() as ChatMessageId;
    let history: ReadonlyArray<ChatMessage>;
    let images: ReadonlyArray<ChatMessageAttachment>;
    sendsInFlight.add(chatId);
    try {
      history = get().chatMessages[chatId] ?? (await activeChatBackend.listMessages({ chatId }));
      images = await saveChatImages({ chatId, messageId: askedId, attachments: wanted, at });
    } catch (error) {
      if (queuedId !== undefined) {
        throw error;
      }
      return false;
    } finally {
      sendsInFlight.delete(chatId);
    }
    if (
      findChat({ state: get(), chatId }) === null ||
      (queuedId !== undefined && !isQueued({ state: get(), chatId, itemId: queuedId }))
    ) {
      return false;
    }
    const asked = draftChatMessage({
      chatId,
      role: 'user',
      content: question,
      status: 'done',
      at,
      id: askedId,
      attachments: images,
    });
    const hasImages =
      isImagesOn &&
      (images.length > 0 || history.some((message) => message.attachments.length > 0));
    const reply = draftChatMessage({
      chatId,
      role: 'assistant',
      content: '',
      status: 'streaming',
      at,
      provider: chat.provider,
      model: chat.model,
      effort: chat.effort,
      route: runRouteOf({ provider: chat.provider, model: chat.model }),
    });
    const title =
      history.length === 0 && chat.title === NEW_CHAT_TITLE
        ? chatTitleFromQuestion({
            question: question === '' ? (images[0]?.fileName ?? '') : question,
          })
        : null;

    set((state) => ({
      ...(queuedId !== undefined && withoutQueuedTurn({ state, chatId, itemId: queuedId })),
      chatMessages: { ...state.chatMessages, [chatId]: [...history, asked, reply] },
      chatStreams: {
        ...state.chatStreams,
        [chatId]: { runId, messageId: reply.id, isStopping: false },
      },
      ...patchChatSummary({
        state,
        chatId,
        patch: { lastActivityAt: at, updatedAt: at, ...(title !== null && { title }) },
      }),
    }));

    onAccepted?.();

    const account = accountOf({ state: get(), providerId: chat.provider });
    let outcome: ChatTurnOutcome;
    try {
      await activeChatBackend.insertMessage({ message: asked });
      await activeChatBackend.insertMessage({ message: reply });
      if (title !== null) {
        await activeChatBackend.rename({ chatId, title, now: at });
      }
      const plan = planChatTurn({
        state: get(),
        chat,
        history,
        question: question === '' ? IMAGE_ONLY_QUESTION : question,
        runId,
        imagesOf: hasImages ? askedId : null,
      });
      if (plan.kind === 'ready') {
        set((state) =>
          patchChatMessage({
            state,
            chatId,
            messageId: reply.id,
            update: (message) => ({ ...message, effort: plan.effort }),
          }),
        );
      }
      const isStopping = (): boolean => get().chatStreams[chatId]?.isStopping === true;
      outcome =
        plan.kind === 'blocked'
          ? { status: 'failed', error: plan.error }
          : isStopping()
            ? STOPPED_BEFORE_LAUNCH
            : await activeChatBackend.runTurn({
                request: plan.request,
                onStarted: () => {
                  if (!isStopping()) {
                    return;
                  }
                  void activeChatBackend.cancelTurn({ runId });
                },
                onText: (delta) => {
                  liveTextRegistry.mark({ runId: reply.id });
                  set((state) =>
                    patchChatMessage({
                      state,
                      chatId,
                      messageId: reply.id,
                      update: (message) => appendReplyText({ message, delta }),
                    }),
                  );
                },
                onRead: (path) =>
                  set((state) =>
                    patchChatMessage({
                      state,
                      chatId,
                      messageId: reply.id,
                      update: (message) => addReplyRead({ message, path }),
                    }),
                  ),
              });
    } catch (error) {
      outcome = { status: 'failed', error: formatError(error) };
    }
    learnFromRefusedChat({
      get,
      providerId: chat.provider,
      modelKey: chat.model,
      account,
      outcome,
    });
    const status = await finishReply({ set, get, chatId, messageId: reply.id, outcome });
    if (status === 'done') {
      void get().drainChatQueue({ chatId });
    }
    return true;
  };
