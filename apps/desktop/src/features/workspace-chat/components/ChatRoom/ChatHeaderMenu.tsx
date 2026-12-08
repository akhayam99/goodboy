import { useMemo } from 'react';
import type { ChatSummary } from '@goodboy/types';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { offerArchiveUndo } from '../../offerArchiveUndo';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import type { ObjectTarget } from '../../../actions/types';

type FailureParams = {
  readonly title: string;
  readonly error: unknown;
};

type Props = {
  readonly chat: ChatSummary;
  readonly onRemoved: () => void;
};

export const ChatHeaderMenu = ({ chat, onRemoved }: Props) => {
  const deleteChats = useAppStore((state) => state.deleteChats);
  const archiveChats = useAppStore((state) => state.archiveChats);
  const showToast = useShowToast();
  const { id: chatId, workspaceId, title } = chat;

  const reportFailure = ({ title: failureTitle, error }: FailureParams): void => {
    void useAppStore
      .getState()
      .reportError({ recovery: NOTHING_CHANGED, title: failureTitle, error, workspaceId });
  };

  const remove = async (): Promise<void> => {
    try {
      await deleteChats({ workspaceId, chatIds: [chatId] });
    } catch (error) {
      reportFailure({ title: "Couldn't delete the chat", error });
      return;
    }
    onRemoved();
  };

  const archive = async (): Promise<void> => {
    try {
      await archiveChats({ workspaceId, chatIds: [chatId] });
    } catch (error) {
      reportFailure({ title: "Couldn't archive the chat", error });
      return;
    }
    offerArchiveUndo({
      workspaceId,
      chatIds: [chatId],
      title: 'Chat archived',
      message: title,
      selectedId: chatId,
      showToast,
    });
    onRemoved();
  };

  const target = useMemo<ObjectTarget>(
    () => ({
      kind: 'chat',
      facts: {
        chatId,
        title,
        isPinned: chat.pinnedAt !== null,
        isUnread: false,
        onToggleUnread: () => undefined,
        onTogglePin: () => undefined,
        onArchive: () => void archive(),
        onDelete: remove,
      },
    }),
    [chatId, title, chat.pinnedAt, archive, remove],
  );

  return (
    <ObjectOverflowMenu
      target={target}
      label="Chat actions"
      only={chat.archivedAt === null ? ['chat.archive', 'chat.delete'] : ['chat.delete']}
    />
  );
};
