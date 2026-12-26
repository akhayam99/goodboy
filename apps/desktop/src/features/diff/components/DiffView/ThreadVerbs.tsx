import { Trash2 } from '@goodboy/ui/icons';
import { Button, ConfirmPopover, ICON_SIZE } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { CommentFixVerb } from '../../../actions/CommentFixVerb';
import type { HostThreadVerbs } from '../../hooks/useHostThreadVerbs';
import type { DiffComments, DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
  readonly comments: DiffComments;
  readonly verbs: HostThreadVerbs;
  readonly onEdit: () => void;
};

export const ThreadVerbs = ({ thread, comments, verbs, onEdit }: Props) => {
  const { onEdit: saveEdit, onDelete, onReopen } = comments;
  const isReadOnly = comments.isReadOnly === true;
  const fixTarget = isReadOnly || thread.isResolved ? undefined : thread.fixTarget;
  const canEdit = thread.canEdit && saveEdit !== undefined;
  const canReopen = thread.canReopen && onReopen !== undefined;
  const canDelete = thread.canDelete !== false && onDelete !== undefined && !thread.isResolved;
  const remove = (): void => onDelete?.(thread.id);
  if (
    fixTarget === undefined &&
    !canEdit &&
    !canReopen &&
    !canDelete &&
    !verbs.canReply &&
    !verbs.canResolve
  ) {
    return null;
  }
  return (
    <div className="flex min-h-7 min-w-0 flex-wrap items-center gap-1">
      {fixTarget === undefined ? null : <CommentFixVerb {...fixTarget} />}
      {verbs.canReply ? (
        <Button
          size="sm"
          variant="quiet"
          data-thread-verb="reply"
          aria-expanded={verbs.isReplying}
          onClick={verbs.openReply}
        >
          Reply
        </Button>
      ) : null}
      {verbs.canResolve ? (
        <Button
          size="sm"
          variant="quiet"
          isBusy={verbs.isBusy}
          busyLabel="Resolving"
          onClick={verbs.resolve}
        >
          Resolve
        </Button>
      ) : null}
      {canEdit ? (
        <Button size="sm" variant="quiet" onClick={onEdit}>
          Edit
        </Button>
      ) : null}
      {canReopen ? (
        <Button size="sm" variant="quiet" onClick={() => onReopen(thread.id)}>
          Reopen
        </Button>
      ) : null}
      {!canDelete ? null : thread.canRestore === true ? (
        <Button
          size="sm"
          variant="quiet"
          intent={actionIntentOf({ verb: 'delete' })}
          onClick={remove}
        >
          Delete
        </Button>
      ) : (
        <ConfirmPopover
          role="danger"
          icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
          title="Delete this comment?"
          description="It's removed from the review."
          confirmLabel="Delete comment"
          onConfirm={remove}
          trigger={({ arm }) => (
            <Button
              size="sm"
              variant="quiet"
              intent={actionIntentOf({ verb: 'delete' })}
              onClick={arm}
            >
              Delete
            </Button>
          )}
        />
      )}
    </div>
  );
};
