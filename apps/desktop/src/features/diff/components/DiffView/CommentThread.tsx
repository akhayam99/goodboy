import { useContext, useEffect, useRef, useState } from 'react';
import { Lock, Trash2 } from '@goodboy/ui/icons';
import {
  Button,
  Chip,
  ConfirmPopover,
  FOCUS_RING,
  cn,
  formatError,
  ICON_SIZE,
  OptionalTooltip,
  ToneBar,
} from '@goodboy/ui';
import { formatAge } from '../../../../shared/utils/time/formatAge';

import type { DiffComments, DiffThread } from './types';
import { THREAD_ACTION_CLASS as ACTION_CLASS } from './threadActionClass';
import { ThreadActionButton } from './ThreadActionButton';
import { CommentComposer } from './CommentComposer';
import { CommentBody } from '../../../../shared/components/CommentBody';
import { ThreadReplies } from '../../../../shared/components/ThreadReplies';
import { repliesLabel } from '../../../../shared/utils/repliesLabel';
import { ThreadFixVerb } from './ThreadFixVerb';
import { ThreadKindChip } from './ThreadKindChip';
import { ThreadOutdatedChip } from './ThreadOutdatedChip';
import { ThreadWho } from './ThreadWho';
import { ThreadVisitHold } from './threadVisitHold';
import { ThreadCommentResult } from '../../../resolve/components/CommentResult/ThreadCommentResult';
import { kindLabelOf } from './threadKind';
import { useHostThreadVerbs } from '../../hooks/useHostThreadVerbs';
import { useNow } from '../../../../shared/hooks/useNow';
import { isReportedError } from '../../../../store/slices/notifications/reportedError';

type Props = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
};

type DeleteButtonParams = {
  readonly onClick: () => void;
};

const excerpt = (body: string): string => {
  const line = body.split('\n')[0] ?? '';
  return line.length > 60 ? `${line.slice(0, 57)}...` : line;
};

export const CommentThread = ({ thread, comments }: Props) => {
  const now = useNow(30_000);
  const [editing, setEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const lockReason = thread.lockReason ?? null;
  const isLocked = lockReason !== null;
  const replyCount = thread.replies?.length ?? 0;
  const verbs = useHostThreadVerbs({ thread, comments });
  const ownHold = useRef(new Set<string>());
  const held = useContext(ThreadVisitHold) ?? ownHold.current;
  const [, setOpened] = useState(0);
  const isResolved = thread.isResolved;
  useEffect(() => {
    if (!isResolved) {
      held.add(thread.id);
    }
  }, [held, isResolved, thread.id]);
  const hasResult = thread.hasResult === true && thread.fixTarget !== undefined;
  const isShownOpen = !isResolved || held.has(thread.id) || editing || verbs.isReplying;
  const openResult = (): void => {
    held.add(thread.id);
    setOpened((count) => count + 1);
  };
  const summary = (
    <>
      <span className="shrink-0 font-medium">{thread.statusLabel}</span>
      <span aria-hidden>·</span>
      <span className="min-w-0 truncate">&ldquo;{excerpt(thread.body)}&rdquo;</span>
    </>
  );

  if (!isShownOpen) {
    return (
      <article
        aria-label={`${kindLabelOf({ thread })} from ${thread.author}, ${thread.statusLabel.toLowerCase()}`}
        data-slot="diff-thread"
        data-thread-id={thread.id}
        tabIndex={-1}
        data-thread-state="resolved"
        data-thread-source={thread.source}
        className="flex min-w-0 items-center gap-1 rounded-md bg-subtle px-3 py-1 text-chip text-muted-foreground"
      >
        <ThreadKindChip thread={thread} />
        {hasResult ? (
          <button
            type="button"
            aria-expanded={false}
            className={cn('flex min-w-0 items-center gap-1 rounded-sm text-left', FOCUS_RING)}
            onClick={openResult}
          >
            {summary}
          </button>
        ) : (
          summary
        )}
        {(thread.actions ?? []).map((action) => (
          <span key={action.id} className="flex shrink-0 items-center gap-2">
            <span aria-hidden>·</span>
            <ThreadActionButton action={action} />
          </span>
        ))}
        {thread.canReopen && comments.onReopen ? (
          <>
            <span aria-hidden>·</span>
            <button
              type="button"
              className={ACTION_CLASS}
              onClick={() => comments.onReopen?.(thread.id)}
            >
              Reopen
            </button>
          </>
        ) : null}
      </article>
    );
  }

  if (editing && comments.onEdit) {
    return (
      <CommentComposer
        label="Edit comment"
        submitLabel="Save"
        initialBody={thread.body}
        isBusy={isSaving}
        error={editError}
        onSubmit={({ body }) => {
          setIsSaving(true);
          setEditError(null);
          void Promise.resolve(comments.onEdit?.(thread.id, body))
            .then(() => setEditing(false))
            .catch((caught: unknown) => {
              if (!isReportedError(caught)) {
                setEditError(formatError(caught));
              }
            })
            .finally(() => setIsSaving(false));
        }}
        onCancel={() => {
          setEditError(null);
          setEditing(false);
        }}
      />
    );
  }

  const deleteButton = ({ onClick }: DeleteButtonParams) => (
    <OptionalTooltip content={lockReason}>
      <button type="button" className={ACTION_CLASS} disabled={isLocked} onClick={onClick}>
        Delete
      </button>
    </OptionalTooltip>
  );
  const deleteControl =
    thread.canRestore === true ? (
      deleteButton({ onClick: () => comments.onDelete?.(thread.id) })
    ) : (
      <ConfirmPopover
        role="danger"
        icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
        title="Delete this comment?"
        description="It's removed from the review."
        confirmLabel="Delete comment"
        onConfirm={() => comments.onDelete?.(thread.id)}
        trigger={({ arm }) => deleteButton({ onClick: arm })}
      />
    );

  return (
    <article
      aria-label={`${kindLabelOf({ thread })} from ${thread.author}`}
      data-slot="diff-thread"
      data-thread-id={thread.id}
      tabIndex={-1}
      data-thread-state={isResolved ? 'resolved' : 'open'}
      data-thread-source={thread.source}
      className="relative flex min-w-0 flex-col gap-2 rounded-md bg-elevated py-2 pl-4 pr-3"
    >
      <ToneBar tone={thread.tone} density="card" />
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-meta text-muted-foreground">
        <ThreadWho thread={thread} />
        <ThreadKindChip thread={thread} />
        {thread.statusLabel === '' ? null : (
          <Chip tone={thread.tone} kind="state" bordered={false} label={thread.statusLabel} />
        )}
        <ThreadOutdatedChip thread={thread} />
        <span>{formatAge({ from: thread.createdAt, now })}</span>
        {replyCount > 0 ? <span>{repliesLabel({ count: replyCount })}</span> : null}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {(thread.actions ?? []).map((action) => (
            <ThreadActionButton key={action.id} action={action} />
          ))}
          <ThreadFixVerb thread={thread} />
          {verbs.canReply ? (
            <button
              type="button"
              className={ACTION_CLASS}
              aria-expanded={verbs.isReplying}
              onClick={verbs.openReply}
            >
              Reply
            </button>
          ) : null}
          {verbs.canResolve ? (
            <Button
              variant="quiet"
              size="xs"
              isBusy={verbs.isBusy}
              busyLabel="Resolving"
              onClick={verbs.resolve}
            >
              Resolve
            </Button>
          ) : null}
          {verbs.canOpenInComments ? (
            <button type="button" className={ACTION_CLASS} onClick={verbs.openInComments}>
              Open in Review
            </button>
          ) : null}
          {thread.canEdit && comments.onEdit ? (
            <button type="button" className={ACTION_CLASS} onClick={() => setEditing(true)}>
              Edit
            </button>
          ) : null}
          {thread.canReopen && comments.onReopen ? (
            <button
              type="button"
              className={ACTION_CLASS}
              onClick={() => comments.onReopen?.(thread.id)}
            >
              Reopen
            </button>
          ) : null}
          {thread.canDelete !== false && comments.onDelete ? deleteControl : null}
        </span>
      </div>
      <div className="min-w-0">
        <CommentBody body={thread.body} />
      </div>
      {replyCount > 0 ? <ThreadReplies replies={thread.replies ?? []} mode="collapsed" /> : null}
      {verbs.isReplying ? (
        <CommentComposer
          label={`Reply to ${thread.author}`}
          submitLabel="Reply"
          isBusy={verbs.isBusy}
          error={verbs.error}
          onSubmit={({ body }) => verbs.sendReply(body)}
          onCancel={verbs.cancelReply}
        />
      ) : null}
      {!verbs.isReplying && verbs.error !== null ? (
        <p role="alert" className="text-meta text-danger">
          {verbs.error}
        </p>
      ) : null}
      {isLocked || (thread.meta ?? null) !== null ? (
        <div className="flex min-w-0 items-center gap-1 text-meta text-faint-foreground">
          {isLocked ? (
            <>
              <Lock size={ICON_SIZE.row} aria-hidden className="shrink-0" />
              <span className="shrink-0">{lockReason}</span>
            </>
          ) : null}
          {isLocked && (thread.meta ?? null) !== null ? <span aria-hidden>·</span> : null}
          {(thread.meta ?? null) !== null ? (
            <span className="min-w-0 truncate">{thread.meta}</span>
          ) : null}
        </div>
      ) : null}
      {hasResult && thread.fixTarget !== undefined ? (
        <ThreadCommentResult
          sessionId={thread.fixTarget.sessionId}
          threadId={thread.fixTarget.threadId}
          onGoToComment={comments.onGoToComment}
          onShowInDiff={comments.onShowInDiff}
        />
      ) : null}
      {thread.footer ?? null}
    </article>
  );
};
