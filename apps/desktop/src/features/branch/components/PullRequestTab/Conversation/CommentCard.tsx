import type { PullRequestComment } from '@goodboy/core/review-source';
import { Button, StatusDot } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { Person } from '../../../../../shared/components/Person';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { RenderedBody } from '../RenderedBody';

type CommentParams = {
  readonly comment: PullRequestComment;
};

type Props = CommentParams & {
  readonly isSent: boolean;
  readonly isNew: boolean;
  readonly now: number;
  readonly workspaceId: WorkspaceId | null;
  readonly onReply: ((params: CommentParams) => void) | null;
  readonly onStartRun: (params: CommentParams) => void;
};

export const CommentCard = ({
  comment,
  isSent,
  isNew,
  now,
  workspaceId,
  onReply,
  onStartRun,
}: Props) => {
  const { author } = comment;
  return (
    <article
      aria-label={`Comment by ${author.login}`}
      data-activity="comment"
      className="flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-background px-3 py-2"
    >
      <header className="flex min-w-0 items-center gap-tight">
        <Person login={author.login} avatarUrl={author.avatarUrl} size="md" isNameHidden />
        <span className="min-w-0 truncate text-ui text-strong text-foreground">{author.login}</span>
        {isNew ? <StatusDot tone="unread" title="New" /> : null}
        <span className="flex-1" />
        <span className="shrink-0 text-meta text-muted-foreground">
          {isSent ? (
            'Sent'
          ) : (
            <time dateTime={comment.createdAt}>{formatAge({ from: comment.createdAt, now })}</time>
          )}
        </span>
      </header>
      <RenderedBody text={comment.body} workspaceId={workspaceId} />
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        {onReply === null ? null : (
          <Button
            size="xs"
            variant="ghost"
            aria-label={`Reply to ${author.login}`}
            onClick={() => onReply({ comment })}
          >
            Reply
          </Button>
        )}
        <Button
          size="xs"
          variant="ghost"
          aria-label={`Start a run from the comment by ${author.login}`}
          onClick={() => onStartRun({ comment })}
        >
          Start a run
        </Button>
      </div>
    </article>
  );
};
