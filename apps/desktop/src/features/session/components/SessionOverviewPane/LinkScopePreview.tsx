import { Button, FOCUS_RING, cn } from '@goodboy/ui';
import type { SessionExternalTaskProvider } from '@goodboy/types';
import { TaskLinkChip } from '../../../../shared/components/TaskLinkChip';
import { LINKED_LABEL } from './linkScope';

type Props = {
  readonly provider: SessionExternalTaskProvider;
  readonly identifier: string;
  readonly isClosing: boolean;
  readonly isLinking: boolean;
  readonly isDuplicate: boolean;
  readonly canStar: boolean;
  readonly isStarred: boolean;
  readonly onStar: () => void;
  readonly onToggleClosing: () => void;
  readonly onLink: () => void;
  readonly onCancel: () => void;
};

export const LinkScopePreview = ({
  provider,
  identifier,
  isClosing,
  isLinking,
  isDuplicate,
  canStar,
  isStarred,
  onStar,
  onToggleClosing,
  onLink,
  onCancel,
}: Props) => (
  <div aria-label="Link preview" className="flex flex-col gap-tight p-default">
    <div className="flex min-w-0 items-center gap-tight">
      <TaskLinkChip provider={provider} identifier={identifier} />
      <span className="truncate text-meta text-muted-foreground">not on a branch yet</span>
    </div>
    <p className="text-meta text-foreground">
      {isDuplicate ? (
        `${LINKED_LABEL} already.`
      ) : isClosing ? (
        <>
          {`Will close ${identifier} when merged · `}
          <button
            type="button"
            onClick={onToggleClosing}
            className={cn(
              'text-muted-foreground underline-offset-2 hover:text-foreground hover:underline',
              FOCUS_RING,
            )}
          >
            Don’t close
          </button>
        </>
      ) : (
        <>
          {`Part of ${identifier}. It stays open when merged. `}
          <button
            type="button"
            onClick={onToggleClosing}
            className={cn(
              'text-muted-foreground underline-offset-2 hover:text-foreground hover:underline',
              FOCUS_RING,
            )}
          >
            Close it instead
          </button>
        </>
      )}
    </p>
    <div className="flex items-center gap-tight">
      <Button
        size="sm"
        variant="primary"
        isBusy={isLinking}
        disabled={isDuplicate}
        onClick={onLink}
      >
        {`Link ${identifier}`}
      </Button>
      {canStar ? (
        <Button size="sm" variant="ghost" disabled={isLinking || isStarred} onClick={onStar}>
          {isStarred ? 'Starred' : 'Star it'}
        </Button>
      ) : null}
      <Button size="sm" variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  </div>
);
