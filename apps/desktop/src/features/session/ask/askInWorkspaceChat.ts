import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import type { ChatId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import type { PendingAttachment } from '../../attachments/pendingAttachment';
import type { ChatRouting } from '../../conversation/chatRouting';
import { defaultRoutingOfWorkspace } from '../../workspace-chat/defaultRoutingOfWorkspace';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly question: string;
  readonly routing?: ChatRouting;
  readonly attachments?: ReadonlyArray<PendingAttachment>;
};

export const askInWorkspaceChat = async ({
  workspaceId,
  question,
  routing,
  attachments = [],
}: Params): Promise<ChatId | null> => {
  const text = question.trim();
  if (text === '' && attachments.length === 0) {
    return null;
  }
  const state = useAppStore.getState();
  try {
    const { provider, model, effort } =
      routing ?? (await defaultRoutingOfWorkspace({ state, workspaceId }));
    const chatId = await state.createChat({ workspaceId, provider, model });
    if (effort !== null) {
      await state.setChatModel({ chatId, provider, model, effort });
    }
    await useAppStore.getState().sendChatMessage({
      chatId,
      content: text,
      ...(attachments.length > 0 && { attachments }),
    });
    return chatId;
  } catch (error) {
    void useAppStore
      .getState()
      .reportError({ recovery: CHECK_STATE, title: "Couldn't start the chat", error, workspaceId });
    return null;
  }
};
