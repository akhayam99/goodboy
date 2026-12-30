import {
  brandId,
  type Chat,
  type ChatId,
  type ProviderRunId,
  type WorkspaceId,
} from '@goodboy/types';
import { isoNow } from '@goodboy/types/helpers';
import { useAppStore } from '../../../store';
import { planChatTurn } from '../../../store/slices/chats/planChatTurn';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { accountOf } from '../../../store/slices/providers/accountOf';
import { learnFromRefusedChat } from '../../../store/slices/providers/learnFromRefusedChat';
import type { ChatTurnOutcome } from '../../conversation/chatTurnOutcome';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { activeChatBackend } from '../../workspace-chat/activeChatBackend';
import type { RunChatTurnParams } from '../../workspace-chat/runChatTurn';
import { defaultRoutingOfWorkspace } from '../../workspace-chat/defaultRoutingOfWorkspace';
import type { MailCodeCheck } from './mailChatTypes';
import { mailCodeFindingOf } from './mailCodeFindingOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly runId: ProviderRunId;
  readonly title: string;
  readonly prompt: string;
  readonly isWanted: () => boolean;
};

type AnswerParams = {
  readonly chat: Chat;
  readonly runId: ProviderRunId;
  readonly question: string;
  readonly isWanted: () => boolean;
};

type SaidParams = { readonly said: Array<string> };

type ClearParams = { readonly chatId: ChatId };

const textInto =
  ({ said }: SaidParams): RunChatTurnParams['onText'] =>
  (delta) => {
    said.push(delta);
  };

const answerOf = async ({ chat, runId, question, isWanted }: AnswerParams): Promise<string> => {
  const plan = planChatTurn({
    state: useAppStore.getState(),
    chat: { ...chat, preview: null, modelsUsed: [], messageCount: 0 },
    history: [],
    question,
    runId,
  });
  if (plan.kind === 'blocked') {
    throw new Error(plan.error);
  }
  if (!isWanted()) {
    return '';
  }
  const account = accountOf({ state: useAppStore.getState(), providerId: chat.provider });
  const said: Array<string> = [];
  const outcome: ChatTurnOutcome = await activeChatBackend.runTurn({
    request: plan.request,
    onText: textInto({ said }),
    onRead: () => undefined,
    onStarted: () => {
      if (!isWanted()) {
        void activeChatBackend.cancelTurn({ runId });
      }
    },
  });
  learnFromRefusedChat({
    get: useAppStore.getState,
    providerId: chat.provider,
    modelKey: chat.model,
    account,
    outcome,
  });
  if (outcome.status === 'failed' && isWanted()) {
    throw new Error(outcome.error);
  }
  return said.join('');
};

const clearChat = async ({ chatId }: ClearParams): Promise<void> => {
  try {
    await activeChatBackend.deleteChats({ chatIds: [chatId] });
  } catch (error) {
    void useAppStore.getState().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't clear a finished check",
      error,
    });
  }
};

export const askCodeOnce = async ({
  workspaceId,
  runId,
  title,
  prompt,
  isWanted,
}: Params): Promise<Pick<MailCodeCheck, 'found' | 'readBy'>> => {
  const { provider, model, effort } = await defaultRoutingOfWorkspace({
    state: useAppStore.getState(),
    workspaceId,
  });
  const now = isoNow();
  const chat: Chat = {
    id: brandId<ChatId>({ value: crypto.randomUUID() }),
    workspaceId,
    title,
    provider,
    model,
    effort,
    pinnedAt: null,
    archivedAt: now,
    lastActivityAt: now,
    createdAt: now,
    updatedAt: now,
  };
  await activeChatBackend.insertChat({ chat });
  try {
    const answer = await answerOf({
      chat,
      runId,
      question: prompt,
      isWanted,
    });
    return {
      found: mailCodeFindingOf({ answer }),
      readBy: { providerId: provider, label: PROVIDER_LABEL[provider] },
    };
  } finally {
    await clearChat({ chatId: chat.id });
  }
};
