import type { ChatSummary } from '@goodboy/types';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { offerArchiveUndo } from '../../offerArchiveUndo';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import type { ObjectTarget } from '../../../actions/types';
import { chatHeadAnchorOf } from './chatHeadAnchorOf';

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
  const restoreChats = useAppStore((state) => state.restoreChats);
  const pinChat = useAppStore((state) => state.pinChat);
  const markChatRead = useAppStore((state) => state.markChatRead);
  const markChatUnread = useAppStore((state) => state.markChatUnread);
  const isUnread = useAppStore((state) => state.unreadChatIds.includes(chat.id));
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

  const restore = async (): Promise<void> => {
    try {
      await restoreChats({ workspaceId, chatIds: [chatId] });
    } catch (error) {
      reportFailure({ title: "Couldn't restore the chat", error });
    }
  };

  const togglePin = async (): Promise<void> => {
    const isPinned = chat.pinnedAt === null;
    try {
      await pinChat({ chatId, isPinned });
    } catch (error) {
      reportFailure({
        title: isPinned ? "Couldn't pin the chat" : "Couldn't unpin the chat",
        error,
      });
    }
  };

  const target: ObjectTarget = {
    kind: 'chat',
    facts: {
      chatId,
      title,
      isPinned: chat.pinnedAt !== null,
      isUnread,
      isArchived: chat.archivedAt !== null,
      onToggleUnread: () => (isUnread ? markChatRead({ chatId }) : markChatUnread({ chatId })),
      onTogglePin: () => void togglePin(),
      onArchive: () => void archive(),
      onRestore: () => void restore(),
      onDelete: remove,
    },
  };

  return (
    <ObjectOverflowMenu
      target={target}
      label="Chat actions"
      anchorKey={chatHeadAnchorOf({ chatId })}
    />
  );
};
