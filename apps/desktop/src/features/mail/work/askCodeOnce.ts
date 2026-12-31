import {
  brandId,
  type Chat,
  type ChatId,
  type ProviderRunId,
  type ProviderUsage,
  type WorkspaceId,
} from '@goodboy/types';
import { isAbsolutePath, isoNow } from '@goodboy/types/helpers';
import { joinPath } from '../../../shared/utils/nativePath/joinPath';
import { useAppStore } from '../../../store';
import { planChatTurn } from '../../../store/slices/chats/planChatTurn';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { accountOf } from '../../../store/slices/providers/accountOf';
import { learnFromRefusedChat } from '../../../store/slices/providers/learnFromRefusedChat';
import type { ChatTurnOutcome } from '../../conversation/chatTurnOutcome';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { activeChatBackend } from '../../workspace-chat/activeChatBackend';
import type { RunChatTurnParams } from '../../workspace-chat/runChatTurn';
import type { ChatRouting } from '../../conversation/chatRouting';
import { defaultRoutingOfWorkspace } from '../../workspace-chat/defaultRoutingOfWorkspace';
import type { MailCodeCheck } from './mailChatTypes';
import { NOT_TOLD } from './NOT_TOLD';
import { sumSpendOf } from './sumSpendOf';
import { usageSpendOf, type UsageSpend } from './usageSpendOf';

export type CodeRead<T = string> = Pick<MailCodeCheck, 'readBy'> & {
  readonly found: T | null;
  readonly spend: UsageSpend;
  readonly paths: ReadonlyArray<string>;
  readonly isUnconfined?: true;
};

type FindingParams = { readonly answer: string };

type PathParams = { readonly path: string };

type Params<T> = {
  readonly workspaceId: WorkspaceId;
  readonly runId: ProviderRunId;
  readonly title: string;
  readonly prompt: string;
  readonly findingOf: (params: FindingParams) => T | null;
  readonly onPath?: (params: PathParams) => void;
  readonly isWanted: () => boolean;
  readonly routing?: ChatRouting;
  readonly isConfinedOnly?: boolean;
};

type AnswerParams = {
  readonly chat: Chat;
  readonly runId: ProviderRunId;
  readonly question: string;
  readonly onPath: (params: PathParams) => void;
  readonly isConfinedOnly: boolean;
  readonly isWanted: () => boolean;
};

type Answer = {
  readonly text: string;
  readonly spend: UsageSpend;
  readonly paths: ReadonlyArray<string>;
  readonly isUnconfined?: true;
};

type SaidParams = { readonly said: Array<string> };

type PathsParams = Pick<AnswerParams, 'onPath'> & {
  readonly paths: Set<string>;
  readonly workingDir: string;
};

type UsagesParams = { readonly usages: Array<ProviderUsage> };

type ClearParams = { readonly chatId: ChatId };

const textInto =
  ({ said }: SaidParams): RunChatTurnParams['onText'] =>
  (delta) => {
    said.push(delta);
  };

const pathInto =
  ({ paths, workingDir, onPath }: PathsParams): RunChatTurnParams['onRead'] =>
  (path) => {
    const whole = isAbsolutePath({ path }) ? path : joinPath({ base: workingDir, parts: [path] });
    paths.add(whole);
    onPath({ path: whole });
  };

const usageInto =
  ({ usages }: UsagesParams): NonNullable<RunChatTurnParams['onUsage']> =>
  (usage) => {
    usages.push(usage);
  };

const answerOf = async ({
  chat,
  runId,
  question,
  onPath,
  isConfinedOnly,
  isWanted,
}: AnswerParams): Promise<Answer> => {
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
    return { text: '', spend: NOT_TOLD, paths: [] };
  }
  const account = accountOf({ state: useAppStore.getState(), providerId: chat.provider });
  const said: Array<string> = [];
  const paths = new Set<string>();
  const usages: Array<ProviderUsage> = [];
  const outcome: ChatTurnOutcome = await activeChatBackend.runTurn({
    request: { ...plan.request, ...(isConfinedOnly && { isConfinedOnly: true }) },
    onText: textInto({ said }),
    onRead: pathInto({ paths, workingDir: plan.request.workingDir, onPath }),
    onUsage: usageInto({ usages }),
    onStarted: () => {
      if (!isWanted()) {
        void activeChatBackend.cancelTurn({ runId });
      }
    },
  });
  if (outcome.status === 'failed' && outcome.isUnconfined === true) {
    return { text: '', spend: NOT_TOLD, paths: [], isUnconfined: true };
  }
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
  return {
    text: said.join(''),
    spend: sumSpendOf({
      spends: usages
        .filter(({ inputTokens, outputTokens }) => inputTokens + outputTokens > 0)
        .map((usage) =>
          usageSpendOf({ providerId: chat.provider, model: plan.request.model, usage }),
        ),
    }),
    paths: [...paths],
  };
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

export const askCodeOnce = async <T>({
  workspaceId,
  runId,
  title,
  prompt,
  findingOf,
  onPath = () => undefined,
  isWanted,
  routing,
  isConfinedOnly = false,
}: Params<T>): Promise<CodeRead<T>> => {
  const { provider, model, effort } =
    routing ?? (await defaultRoutingOfWorkspace({ state: useAppStore.getState(), workspaceId }));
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
      onPath,
      isConfinedOnly,
      isWanted,
    });
    return {
      found: findingOf({ answer: answer.text }),
      readBy: { providerId: provider, label: PROVIDER_LABEL[provider] },
      spend: answer.spend,
      paths: answer.paths,
      ...(answer.isUnconfined === true && { isUnconfined: true }),
    };
  } finally {
    await clearChat({ chatId: chat.id });
  }
};
