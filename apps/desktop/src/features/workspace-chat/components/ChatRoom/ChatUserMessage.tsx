import { memo } from 'react';
import type { ChatMessage } from '@goodboy/types';
import { UserText } from '../../../../shared/components/UserText';
import { ChatImageTile } from './ChatImageTile';

type Props = {
  readonly message: ChatMessage;
};

const ChatUserMessageView = ({ message }: Props) => (
  <UserText text={message.content} at={message.createdAt}>
    {message.attachments.length === 0 ? null : (
      <div className="flex flex-wrap gap-2">
        {message.attachments.map((attachment) => (
          <ChatImageTile key={attachment.id} attachment={attachment} />
        ))}
      </div>
    )}
  </UserText>
);

export const ChatUserMessage = memo(ChatUserMessageView);
