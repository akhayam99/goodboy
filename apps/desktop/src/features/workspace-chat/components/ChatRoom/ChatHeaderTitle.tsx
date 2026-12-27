import { useCallback } from 'react';
import { TruncatedText } from '@goodboy/ui';
import type { ChatSummary } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { chatObjectKey } from '../../../actions/kinds/chat';
import { TitleField } from '../../../../shared/components/TitleField';
import { useInlineRename } from '../../../../shared/hooks/useInlineRename';
import { useRenameRequest } from '../../../../shared/hooks/useRenameRequest';
import { CHAT_TITLE_MAX_LENGTH } from '../../chatTitleLimit';
import { chatHeadAnchorOf } from './chatHeadAnchorOf';

type Props = {
  readonly chat: ChatSummary;
  readonly title: string;
};

export const ChatHeaderTitle = ({ chat, title }: Props) => {
  const renameChat = useAppStore((state) => state.renameChat);
  const saveTitle = useCallback(
    (next: string) => renameChat({ chatId: chat.id, title: next }),
    [chat.id, renameChat],
  );
  const rename = useInlineRename({
    value: title,
    maxLength: CHAT_TITLE_MAX_LENGTH,
    onCommit: saveTitle,
  });
  useRenameRequest({
    objectKey: chatObjectKey({ chatId: chat.id }),
    anchorKeys: [chatHeadAnchorOf({ chatId: chat.id })],
    onRename: rename.start,
  });
  return rename.editing ? (
    <TitleField
      density="row"
      ariaLabel="Rename chat"
      draft={rename.draft}
      maxLength={CHAT_TITLE_MAX_LENGTH}
      used={rename.draft.length}
      limit={CHAT_TITLE_MAX_LENGTH}
      error={rename.error}
      canRetry={rename.canRetry}
      isPending={rename.isPending}
      onRetry={() => void rename.commit()}
      onDraftChange={rename.setDraft}
      onKeyDown={rename.onKeyDown}
      onBlur={rename.onBlur}
    />
  ) : (
    <TruncatedText>{title}</TruncatedText>
  );
};
