import {
  brandId,
  type Chat,
  type ChatId,
  type ProviderRunId,
  type WorkspaceId,
} from '@goodboy/types';
import { isoNow } from '@goodboy/types/helpers';
import { formatError } from '@goodboy/ui';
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
import { mailChatKeyOf } from './mailChatKeyOf';
import type { MailCodeCheck } from './mailChatTypes';
import { mailCodeCheckPromptOf } from './mailCodeCheckPromptOf';
import { mailCodeFindingOf } from './mailCodeFindingOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly turnId: string;
};

type AskParams = {
  readonly workspaceId: WorkspaceId;
  readonly runId: ProviderRunId;
  readonly question: string;
  readonly account: string;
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

type SettleParams = { readonly next: MailCodeCheck };

const CHAT_TITLE = 'Check for a mail';
const NO_ANSWER = 'The agent gave no answer. Try again.';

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

const askCode = async ({
  workspaceId,
  runId,
  question,
  account,
  isWanted,
}: AskParams): Promise<Pick<MailCodeCheck, 'found' | 'readBy'>> => {
  const { provider, model, effort } = await defaultRoutingOfWorkspace({
    state: useAppStore.getState(),
    workspaceId,
  });
  const now = isoNow();
  const chat: Chat = {
    id: brandId<ChatId>({ value: crypto.randomUUID() }),
    workspaceId,
    title: CHAT_TITLE,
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
      question: mailCodeCheckPromptOf({ question, account }),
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

export const checkMailInCode = async ({ workspaceId, rowHash, turnId }: Params): Promise<void> => {
  const { mailChats, settleMailTurn } = useAppStore.getState();
  const turn = mailChats[mailChatKeyOf({ workspaceId, rowHash })]?.find(({ id }) => id === turnId);
  const check = turn?.check ?? null;
  if (turn === undefined || check === null || check.status === 'running') {
    return;
  }
  const runId = brandId<ProviderRunId>({ value: crypto.randomUUID() });
  const running: MailCodeCheck = { ...check, status: 'running', runId, error: null };
  const isWanted = (): boolean =>
    useAppStore
      .getState()
      .mailChats[mailChatKeyOf({ workspaceId, rowHash })]?.some(
        (item) => item.id === turnId && item.check?.runId === runId,
      ) === true;
  const settle = ({ next }: SettleParams): void => {
    if (isWanted()) {
      settleMailTurn({ workspaceId, rowHash, turn: { ...turn, check: next } });
    }
  };
  settleMailTurn({ workspaceId, rowHash, turn: { ...turn, check: running } });
  try {
    const { found, readBy } = await askCode({
      workspaceId,
      runId,
      question: turn.question,
      account: check.account,
      isWanted,
    });
    settle({
      next:
        found === null
          ? { ...running, status: 'failed', runId: null, error: NO_ANSWER }
          : { ...running, status: 'done', runId: null, found, readBy },
    });
  } catch (error) {
    settle({ next: { ...running, status: 'failed', runId: null, error: formatError(error) } });
  }
};
