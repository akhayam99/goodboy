import { memo, useMemo } from 'react';
import { Notice, SkeletonText } from '@goodboy/ui';
import { formatErrorForHumans } from '../../../../chat/formatErrorForHumans';
import type { ChatMessage, ChatMessageId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useRevealedMarkdown } from '../../../../chat/reveal/useRevealedMarkdown';
import { StartWorkFromChatButton } from '../../../../../shared/components/StartWorkFromChatButton';
import { UserText } from '../../../../chat/UserText';
import { NAMES } from '../../../../../shared/utils/names';
import type { AskButtonFacts } from '../../askButtons';
import type { AskHandle } from '../../askHandles';
import { useAskActions } from '../../hooks/useAskActions';
import { parseAskAnswer, type ParsedAskAnswer } from '../../parseAskAnswer';
import { AskActions } from './AskActions';
import { AskAnswer } from './AskAnswer';
import { AskReplyFooter } from './AskReplyFooter';

type Props = {
  readonly sessionId: SessionId;
  readonly question: ChatMessage;
  readonly reply: ChatMessage | null;
  readonly facts: AskButtonFacts;
  readonly onOpen: (handle: AskHandle) => void;
  readonly onStartWork: (messageId: ChatMessageId) => void;
};

const NO_HANDLES: ReadonlyArray<AskHandle> = [];

const EMPTY_ANSWER: ParsedAskAnswer = { blocks: [], cited: [], suggestion: null };

const ANSWER_ITEM_KEY = 'answer';

const AskTurnView = ({ sessionId, question, reply, facts, onOpen, onStartWork }: Props) => {
  const handles = useAppStore((state) =>
    reply === null ? NO_HANDLES : (state.askHandles[reply.id] ?? NO_HANDLES),
  );
  const costUsd = useAppStore((state) =>
    reply === null ? null : (state.askReplyMeta[reply.id]?.costUsd ?? null),
  );
  const content = reply?.content ?? '';
  const isStreaming = reply?.status === 'streaming';
  const reveal = useRevealedMarkdown({
    runId: reply?.id ?? question.id,
    itemKey: ANSWER_ITEM_KEY,
    text: content,
    isComplete: !isStreaming,
  });
  const isWriting = isStreaming || reveal.isRevealing;
  const answer = useMemo(() => parseAskAnswer({ text: content, handles }), [content, handles]);
  const shown = useMemo(
    () => (reveal.text === content ? answer : parseAskAnswer({ text: reveal.text, handles })),
    [reveal.text, content, answer, handles],
  );
  const isDone = reply?.status === 'done' && !reveal.isRevealing;
  const actions = useAskActions({ sessionId, answer: isDone ? answer : EMPTY_ANSWER, facts });
  const hasText = shown.blocks.length > 0;
  const failure =
    reply?.status === 'failed'
      ? formatErrorForHumans({ message: reply.error ?? '', providerId: reply.provider })
      : null;
  return (
    <div data-testid="ask-turn" className="flex flex-col gap-3">
      <UserText text={question.content} at={question.createdAt} />
      {reply === null ? null : (
        <div
          ref={reveal.rootRef}
          aria-busy={isWriting ? true : undefined}
          className="flex min-w-0 flex-col gap-3"
        >
          {isWriting && !hasText ? <SkeletonText lines={2} label="Reading the session" /> : null}
          {hasText ? (
            <AskAnswer
              sessionId={sessionId}
              blocks={shown.blocks}
              isStreaming={isWriting}
              fresh={reveal.fresh}
              onOpen={onOpen}
            />
          ) : null}
          {failure === null ? null : (
            <Notice
              tone="danger"
              placement="inline"
              role="alert"
              title="No answer"
              body={failure.body ?? 'The provider stopped without an answer.'}
              detail={failure.detail}
            />
          )}
          {reply.status === 'stopped' ? (
            <p className="text-meta text-faint-foreground">Stopped</p>
          ) : null}
          {isDone ? <AskActions actions={actions} /> : null}
          {isDone && hasText ? (
            <div className="flex">
              <StartWorkFromChatButton
                messageId={reply.id}
                label={NAMES.startWorkFromAsk}
                onStartWork={onStartWork}
              />
            </div>
          ) : null}
          {isWriting ? null : <AskReplyFooter message={reply} costUsd={costUsd} />}
        </div>
      )}
    </div>
  );
};

export const AskTurn = memo(AskTurnView);
