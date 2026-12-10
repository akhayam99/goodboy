import { memo } from 'react';
import { CopyButton, ICON_SIZE, Markdown, Notice } from '@goodboy/ui';
import type { ChatMessage, ChatMessageId } from '@goodboy/types';

import { AttributionLine } from '../../../../shared/components/AttributionLine';
import { answerAttributionOf } from '../../answerAttributionOf';
import { formatErrorForHumans } from '../../../chat/formatErrorForHumans';
import { useRevealedMarkdown } from '../../../chat/reveal/useRevealedMarkdown';
import { ChatReads } from './ChatReads';
import { ChatTyping } from './ChatTyping';
import { StartWorkFromChatButton } from '../../../../shared/components/StartWorkFromChatButton';

type Props = {
  readonly message: ChatMessage;
  readonly workspaceName: string;
  readonly onStartWork?: (messageId: ChatMessageId) => void;
};

const REPLY_ITEM_KEY = 'reply';

const STOPPED_EARLY = 'The reply stopped early.';

const ChatAssistantMessageView = ({ message, workspaceName, onStartWork }: Props) => {
  const isStreaming = message.status === 'streaming';
  const reveal = useRevealedMarkdown({
    runId: message.id,
    itemKey: REPLY_ITEM_KEY,
    text: message.content,
    isComplete: !isStreaming,
  });
  const isWriting = isStreaming || reveal.isRevealing;
  const hasText = message.content.trim() !== '';
  const attribution = answerAttributionOf({ message });
  if (message.status === 'failed') {
    const failure = formatErrorForHumans({
      message: message.error ?? '',
      providerId: message.provider,
    });
    return (
      <div data-chat-message="assistant" className="flex flex-col gap-tight">
        {hasText ? <Markdown text={message.content} /> : null}
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title="No answer"
          body={failure.body === null || failure.body === '' ? STOPPED_EARLY : failure.body}
          detail={failure.detail}
        />
      </div>
    );
  }
  return (
    <div
      ref={reveal.rootRef}
      data-chat-message="assistant"
      aria-busy={isWriting ? true : undefined}
      className="group/answer flex flex-col gap-tight"
    >
      {hasText && reveal.text !== '' ? <Markdown text={reveal.text} fresh={reveal.fresh} /> : null}
      {isWriting && reveal.text === '' ? <ChatTyping workspaceName={workspaceName} /> : null}
      <ChatReads reads={message.reads} />
      {message.status === 'stopped' ? (
        <p className="text-meta text-faint-foreground">Stopped</p>
      ) : null}
      {isWriting || !hasText ? null : (
        <div className="-ml-2 flex h-7 items-center gap-1">
          <div className="flex items-center gap-1">
            {onStartWork === undefined ? null : (
              <StartWorkFromChatButton messageId={message.id} onStartWork={onStartWork} />
            )}
          </div>
          <span className="flex-1" />
          {attribution === null ? null : (
            <span className="flex min-w-0 pl-2">
              <AttributionLine
                provider={attribution.provider}
                label={attribution.label}
                hover={attribution.hover}
                time={attribution.time}
              />
            </span>
          )}
          <CopyButton
            value={message.content}
            label="Copy the answer"
            presentation="icon"
            tone="faint"
            size={ICON_SIZE.row}
            className="h-6 px-1"
          />
        </div>
      )}
    </div>
  );
};

export const ChatAssistantMessage = memo(ChatAssistantMessageView);
