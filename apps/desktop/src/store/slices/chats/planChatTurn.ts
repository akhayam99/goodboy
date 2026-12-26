import { formatError } from '@goodboy/ui';
import {
  isChatProvider,
  type ChatMessage,
  type ChatMessageId,
  type ChatSummary,
  type EffortLevel,
  isEffortLevel,
  type ProviderRunId,
} from '@goodboy/types';
import { CHAT_PROVIDER_REFUSAL } from '../../../features/workspace-chat/chatProviderRefusal';
import { buildChatSystemPrompt } from '../../../features/workspace-chat/buildChatSystemPrompt';
import { buildChatTurnPrompt } from '../../../features/workspace-chat/buildChatTurnPrompt';
import { chatWorkingFolder } from '../../../features/workspace-chat/chatWorkingFolder';
import {
  resolveChatModel,
  type ChatModelArgs,
} from '../../../features/conversation/resolveChatModel';
import type { ChatTurnRequest } from '../../../features/workspace-chat/runChatTurn';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import type { GetFn } from './types';

const NO_PROJECT_MESSAGE = 'Add a folder to this workspace to ask about its code.';

export type ChatTurnPlan =
  | {
      readonly kind: 'ready';
      readonly request: ChatTurnRequest;
      readonly effort: EffortLevel | null;
    }
  | { readonly kind: 'blocked'; readonly error: string };

type Params = {
  readonly state: ReturnType<GetFn>;
  readonly chat: ChatSummary;
  readonly history: ReadonlyArray<ChatMessage>;
  readonly question: string;
  readonly runId: ProviderRunId;
  readonly imagesOf?: ChatMessageId | null;
};

type ModelPlanParams = Pick<Params, 'chat'>;

type ModelPlan =
  | { readonly kind: 'ready'; readonly args: ChatModelArgs }
  | { readonly kind: 'blocked'; readonly error: string };

const planModel = ({ chat }: ModelPlanParams): ModelPlan => {
  try {
    return {
      kind: 'ready',
      args: resolveChatModel({
        provider: chat.provider,
        modelKey: chat.model,
        effort: chat.effort,
      }),
    };
  } catch (error) {
    return { kind: 'blocked', error: formatError(error) };
  }
};

export const planChatTurn = ({
  state,
  chat,
  history,
  question,
  runId,
  imagesOf = null,
}: Params): ChatTurnPlan => {
  if (!isChatProvider(chat.provider)) {
    return { kind: 'blocked', error: CHAT_PROVIDER_REFUSAL };
  }
  const projects = state.projects
    .filter(
      (project) => project.workspaceId === chat.workspaceId && project.disconnectedAt === undefined,
    )
    .sort((left, right) => {
      const byCreation = left.createdAt.localeCompare(right.createdAt);
      return byCreation !== 0 ? byCreation : left.id.localeCompare(right.id);
    });
  const folder = chatWorkingFolder({ roots: projects.map((project) => project.rootPath) });
  if (folder === null) {
    return { kind: 'blocked', error: NO_PROJECT_MESSAGE };
  }
  const model = planModel({ chat });
  if (model.kind === 'blocked') {
    return model;
  }
  const resolvedEffort = model.args.effort;
  const effort =
    chat.effort ??
    (resolvedEffort !== undefined && isEffortLevel(resolvedEffort) ? resolvedEffort : null);
  const workspace = state.workspaces.find((candidate) => candidate.id === chat.workspaceId);
  return {
    kind: 'ready',
    request: {
      runId,
      chatId: chat.id,
      provider: chat.provider,
      model: model.args.model,
      ...(effort !== null && { effort }),
      ...(model.args.isMaxMode === true && { isMaxMode: true }),
      workingDir: folder.workingDir,
      prompt: buildChatTurnPrompt({ history, question }),
      ...(imagesOf !== null && { images: { messageId: imagesOf } }),
      systemPrompt: buildChatSystemPrompt({
        workspaceName: workspace?.name ?? 'current',
        projects: projects.map((project) => ({
          name: project.name,
          rootPath: project.rootPath,
          description: project.description ?? null,
        })),
        instructions: workspaceInstructionsOf({ state, workspaceId: chat.workspaceId }),
      }),
    },
    effort,
  };
};
