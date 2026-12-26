import { useRef, useState } from 'react';
import { cn, FOCUS_RING } from '@goodboy/ui';
import { CommentBody } from '../../../../shared/components/CommentBody';
import { ThreadReplies } from '../../../../shared/components/ThreadReplies';
import { ThreadWorkLine } from '../../../resolve/ThreadWorkLine';
import { ThreadCommentResult } from '../../../resolve/ThreadCommentResult';
import { useHostThreadVerbs } from '../../hooks/useHostThreadVerbs';
import { threadKindLabelOf } from '../../lib/threadKindLabelOf';
import { useThreadKeys } from '../../hooks/useThreadKeys';
import { CommentComposer } from './CommentComposer';
import { ThreadEditComposer } from './ThreadEditComposer';
import { ThreadFold } from './ThreadFold';
import { ThreadHead } from './ThreadHead';
import { ThreadMenu } from './ThreadMenu';
import { ThreadVerbs } from './ThreadVerbs';
import { UndoFixButton } from './UndoFixButton';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
};

export const CommentThread = ({ thread, comments }: Props) => {
  const rootRef = useRef<HTMLElement | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isOpened, setIsOpened] = useState(false);
  const verbs = useHostThreadVerbs({ thread, comments });
  const keys = useThreadKeys({ rootRef });
  const { fixTarget, isResolved, replies = [] } = thread;
  const isReadOnly = comments.isReadOnly === true;
  const hasResult = thread.hasResult === true && fixTarget !== undefined;
  const work = thread.work ?? null;
  const problem = (verbs.isReplying ? null : verbs.error) ?? thread.error ?? null;
  const label = `${threadKindLabelOf({ thread })} from ${thread.author}`;

  if (isResolved && !isOpened && !verbs.isReplying && !isEditing) {
    return (
      <ThreadFold
        thread={thread}
        comments={comments}
        label={`${label}, ${thread.statusLabel.toLowerCase()}`}
        onOpen={hasResult ? () => setIsOpened(true) : null}
        onReopen={
          thread.canReopen && comments.onReopen !== undefined
            ? () => comments.onReopen?.(thread.id)
            : null
        }
      />
    );
  }

  if (isEditing && comments.onEdit !== undefined) {
    return (
      <ThreadEditComposer
        thread={thread}
        hasPreview={comments.hasPreview === true}
        onEdit={comments.onEdit}
        onDone={() => setIsEditing(false)}
      />
    );
  }

  return (
    <article
      ref={rootRef}
      aria-label={label}
      data-slot="diff-thread"
      data-thread-id={thread.id}
      tabIndex={-1}
      data-thread-state={isResolved ? 'resolved' : 'open'}
      data-thread-source={thread.source}
      onFocus={keys.onFocus}
      onBlur={keys.onBlur}
      className={cn('flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default', FOCUS_RING)}
    >
      <ThreadHead
        thread={thread}
        menu={
          isReadOnly && !verbs.canOpenInComments ? null : (
            <ThreadMenu
              thread={thread}
              onOpenInComments={verbs.canOpenInComments ? verbs.openInComments : null}
            />
          )
        }
      />
      <CommentBody body={thread.body} />
      {replies.length > 0 ? <ThreadReplies replies={replies} mode="collapsed" /> : null}
      {problem === null ? null : (
        <p role="alert" className="text-meta text-danger">
          {problem}
        </p>
      )}
      {work !== null && fixTarget !== undefined ? (
        <ThreadWorkLine
          sessionId={fixTarget.sessionId}
          agentId={work.agentId}
          isQueued={work.isQueued}
          onGoToComment={comments.onGoToComment}
        />
      ) : null}
      {hasResult ? (
        <ThreadCommentResult
          sessionId={fixTarget.sessionId}
          threadId={fixTarget.threadId}
          isActionless={isReadOnly}
          onGoToComment={comments.onGoToComment}
          isOnDiff
        />
      ) : null}
      {isResolved ? (
        <div className="flex min-w-0 flex-wrap items-center gap-tight empty:hidden">
          <UndoFixButton thread={thread} comments={comments} />
        </div>
      ) : null}
      {verbs.isReplying ? (
        <CommentComposer
          label={`Reply to ${thread.author}`}
          submitLabel="Reply"
          hasPreview
          isBusy={verbs.isBusy}
          error={verbs.error}
          onSubmit={({ body }) => verbs.sendReply(body)}
          onCancel={verbs.cancelReply}
        />
      ) : hasResult || work !== null ? null : (
        <ThreadVerbs
          thread={thread}
          comments={comments}
          verbs={verbs}
          onEdit={() => setIsEditing(true)}
        />
      )}
    </article>
  );
};
