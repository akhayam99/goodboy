import { ChevronRight } from '@goodboy/ui/icons';
import { Checkbox, cn, FactCard, ICON_SIZE, Tooltip, FOCUS_RING, StatusDot } from '@goodboy/ui';
import type { FileDiff } from '@goodboy/types';
import { splitPath } from '../../lib/fileStatus';
import { PATH_SPOT } from '../../lib/findSpotOf';
import { FileStatusMark } from '../FileStatusMark';
import { fileRestoreOf } from '../../lib/fileRestoreOf';
import { fileCardOf } from '../../lib/fileCardOf';
import type { ViewedState } from '../../lib/reviewedFiles';
import { ObjectOverflowMenu } from '../../../actions/ObjectOverflowMenu';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import type { DiffFileActions } from './types';
import type { DiffFileActionTarget } from '../../../actions/types';

type Props = {
  readonly file: FileDiff;
  readonly isCollapsed: boolean;
  readonly onToggleCollapsed: () => void;
  readonly viewed: ViewedState | null;
  readonly onToggleViewed: (() => void) | null;
  readonly onOpenInEditor: (() => void) | null;
  readonly onShowWhole: (() => void) | null;
  readonly onCommentOnFile: (() => void) | null;
  readonly fileActions?: DiffFileActions | null;
  readonly isCompact?: boolean;
};

const VIEWED_TIP: Partial<Record<ViewedState, string>> = {
  stale: 'Changed since you viewed it',
  checking: 'Checking if it changed since you viewed it',
  unread: "Its text couldn't be read, so it can't be marked yet",
};

const FILE_HEADER_PX = 36;

const COMPACT_FILE_HEADER_PX = 32;

export const FileHeader = ({
  file,
  isCollapsed,
  onToggleCollapsed,
  viewed,
  onToggleViewed,
  onOpenInEditor,
  onShowWhole,
  onCommentOnFile,
  fileActions = null,
  isCompact = false,
}: Props) => {
  const { dir, name } = splitPath(file.path);
  const isViewed = viewed === 'viewed';
  const isStale = viewed === 'stale';
  const viewedTip = viewed === null ? undefined : VIEWED_TIP[viewed];
  const target: DiffFileActionTarget = {
    kind: 'diffFile',
    facts: {
      path: file.path,
      onOpenInEditor,
      onShowWhole,
      onComment: onCommentOnFile,
      restore: fileRestoreOf({ file, fileActions }),
    },
  };
  const { onComment, restore } = target.facts;
  const isPathOnly =
    onOpenInEditor === null && onShowWhole === null && onComment === null && restore === null;
  const menu = useObjectMenuTrigger({ target, anchorKey: `diff-file:${file.path}` });

  return (
    <div
      data-slot="diff-file-header"
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      className="sticky top-0 z-10 flex min-w-0 flex-col bg-background"
    >
      <div
        className="flex min-w-0 items-center gap-2 rounded-lg bg-subtle px-1"
        style={{ height: isCompact ? COMPACT_FILE_HEADER_PX : FILE_HEADER_PX }}
      >
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? `Expand ${file.path}` : `Collapse ${file.path}`}
          className={cn(
            'flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md pl-1 pr-2 text-left',
            FOCUS_RING,
          )}
        >
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className={cn(
              'shrink-0 text-muted-foreground duration-150 motion-safe:transition-transform',
              !isCollapsed && 'rotate-90',
            )}
          />
          <FileStatusMark status={file.status} />
          <FactCard card={fileCardOf({ file })}>
            <span dir="rtl" className="min-w-0 flex-1 truncate text-left text-code">
              <bdi dir="ltr" data-find-line={PATH_SPOT}>
                <span className="text-faint-foreground">{dir}</span>
                <span className="text-foreground">{name}</span>
              </bdi>
            </span>
          </FactCard>
          <span data-find-skip="" className="shrink-0 text-meta tabular-nums">
            {file.additions > 0 ? <span className="text-success">+{file.additions}</span> : null}
            {file.additions > 0 && file.deletions > 0 ? ' ' : null}
            {file.deletions > 0 ? <span className="text-danger">−{file.deletions}</span> : null}
          </span>
        </button>
        {onToggleViewed === null ? null : (
          <Tooltip
            content={viewedTip ?? ''}
            isSuppressed={viewedTip === undefined}
            anchorClassName="shrink-0"
          >
            <span data-find-skip="" className="inline-flex">
              <Checkbox
                checked={isViewed}
                disabled={viewed === 'checking' || viewed === 'unread'}
                onChange={onToggleViewed}
                label={
                  <>
                    Viewed
                    {isStale ? <StatusDot size="sm" tone="warning" /> : null}
                  </>
                }
                className="h-7 shrink-0 rounded-md pl-0.5 pr-2 text-meta text-muted-foreground hover:bg-hover hover:text-foreground"
              />
            </span>
          </Tooltip>
        )}
        {isCompact ? null : (
          <ObjectOverflowMenu
            target={target}
            anchorKey={`diff-file:${file.path}`}
            label={`More for ${name}`}
            isVerbWhenLone={isPathOnly}
          />
        )}
      </div>
    </div>
  );
};
