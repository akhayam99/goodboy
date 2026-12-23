import {
  Button,
  Chip,
  ICON_SIZE,
  ROW_INTERACTIVE,
  SelectionCheckbox,
  StateDot,
  Tooltip,
  WorkNode,
  cn,
  TruncatedText,
} from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { isBot } from '../../../integrations/github/comment-threads';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { Person } from '../../../../shared/components/Person';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { useNow } from '../../../../shared/hooks/useNow';
import { REVIEW_LAUNCH_LABEL } from '../../reviewLaunchCopy';
import { COMMENT_RUN_COPY } from '../../commentRunCopy';
import { REVIEW_COMMENT_NODE } from '../../reviewCommentState';
import { ITEM_WORK_WORDS } from '../../../live-state/itemWork/itemWorkWords';
import type { CommentWork } from '../../commentWorkOf';
import type { CommentTarget } from '../CommentResult/CommentResultChange';
import { CommentRowWork } from './CommentRowWork';
import type { StopWorkParams } from './CommentWorkLine';
import { entryBodyOf, entryTitleOf } from './entryTitle';
import { rowQualifierOf } from './rowQualifier';
import { RowFixDiffLink } from './RowFixDiffLink';
import { RowFixLine } from './RowFixLine';
import { useCommentRow } from './useCommentRow';
import type { ReviewEntry } from './useReviewEntries';

type RowSelection = {
  readonly isChecked: boolean;
  readonly isSelecting: boolean;
  readonly onToggle: () => void;
};

type Props = {
  readonly sessionId: SessionId;
  readonly entry: ReviewEntry;
  readonly work: CommentWork | null;
  readonly onStopWork: (params: StopWorkParams) => void;
  readonly isUnread: boolean;
  readonly isSelected: boolean;
  readonly isSourceShown: boolean;
  readonly onSelect: () => void;
  readonly onGoToComment: (target: CommentTarget) => void;
  readonly selection: RowSelection | null;
};

export const ReviewListRow = ({
  sessionId,
  entry,
  work,
  onStopWork,
  isUnread,
  isSelected,
  isSourceShown,
  onSelect,
  onGoToComment,
  selection,
}: Props) => {
  const now = useNow(60_000);
  const menu = useObjectMenuTrigger({
    target: { kind: 'reviewComment', sessionId, threadId: entry.threadId },
    anchorKey: `review-row:${entry.threadId}`,
  });
  const row = useCommentRow({ sessionId, entry });
  const hasLine = work !== null || row.isStarting || row.result !== null;
  const canFix = entry.isFixable && entry.state === 'new' && work === null;
  const FixIcon = CONCEPT_ICONS.agents;
  const note = entry.row.reviewerNote;
  const body = entryBodyOf({ entry });
  const title = entryTitleOf({ entry });
  const qualifier = rowQualifierOf({ entry });
  const selectLabel = `${REVIEW_LAUNCH_LABEL.selectRow} ${note?.author ?? ''}`.trim();
  const stateWord = (
    <span data-row-state className="shrink-0 whitespace-nowrap text-muted-foreground">
      {entry.word}
    </span>
  );
  const meta = note === null ? '' : (note.author ?? '');
  const age = note === null ? '' : formatAge({ from: note.createdAtMs, now });
  const place =
    note === null || note.path === null
      ? null
      : `${note.path}${note.line == null ? '' : `:${note.line}`}`;
  return (
    <div
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      className="group/review-row group/select-row group/row relative min-w-0"
    >
      <button
        type="button"
        data-thread-id={entry.threadId}
        aria-current={isSelected ? 'true' : undefined}
        aria-description={qualifier ?? undefined}
        onClick={onSelect}
        className={cn(
          'flex w-full min-w-0 items-start gap-default rounded-md px-3 pt-2 text-left',
          hasLine ? 'pb-1' : 'pb-2',
          ROW_INTERACTIVE,
          isSelected && 'bg-selected',
        )}
      >
        <span
          className={cn(
            'flex h-5 shrink-0 items-center motion-safe:transition-opacity',
            selection !== null &&
              (selection.isChecked || selection.isSelecting
                ? 'opacity-0'
                : 'group-focus-within/review-row:opacity-0 group-hover/review-row:opacity-0'),
          )}
        >
          <WorkNode
            state={REVIEW_COMMENT_NODE[entry.toneKey]}
            label={entry.word}
            mark={{ kind: 'dot' }}
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-tight">
          <span className="flex h-5 min-w-0 items-center gap-2 text-meta">
            {note === null || note.author === '' ? null : (
              <Person
                login={note.author}
                avatarUrl={entry.row.commentThread?.head.authorAvatarUrl ?? null}
                size="xs"
                isBot={isBot(note.author)}
                isNameHidden
              />
            )}
            <span data-row-author className="min-w-0 flex-1 truncate text-muted-foreground">
              {meta}
            </span>
            {isSourceShown && note !== null && note.source === 'note' ? (
              <Chip tone="neutral" kind="state" bordered={false} label="Draft" />
            ) : null}
            <span
              data-row-trailing
              className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums"
            >
              {hasLine ? null : qualifier === null ? (
                stateWord
              ) : (
                <Tooltip content={qualifier}>{stateWord}</Tooltip>
              )}
              {age === '' ? null : (
                <span data-row-age className="text-faint-foreground">
                  {age}
                </span>
              )}
            </span>
          </span>
          {place === null ? null : (
            <TruncatedText
              data-row-file
              className="min-w-0 truncate font-mono text-meta text-faint-foreground"
            >
              {place}
            </TruncatedText>
          )}
          <TruncatedText
            tooltip={body ?? undefined}
            className="min-w-0 truncate text-body text-foreground"
          >
            {title}
          </TruncatedText>
          {entry.fix === null || hasLine ? null : <RowFixLine fix={entry.fix} />}
          {entry.run === null || entry.run.end === 'stopped' ? null : (
            <span data-row-run className="min-w-0 truncate text-meta text-muted-foreground">
              {COMMENT_RUN_COPY.runLine({ title: entry.run.title })}
            </span>
          )}
        </span>
      </button>
      {!hasLine ? null : (
        <div data-row-work="" className="grid grid-cols-[20px_minmax(0,1fr)] gap-default px-3 pb-2">
          <div className="col-start-2 min-w-0">
            <CommentRowWork
              sessionId={sessionId}
              entry={entry}
              work={work}
              result={row.result}
              isStarting={row.isStarting}
              onStopWork={onStopWork}
              onGoToComment={onGoToComment}
            />
          </div>
        </div>
      )}
      {!canFix ? null : (
        <span className={cn('absolute right-2 top-1.5', !row.isStarting && 'row-actions')}>
          <Button
            size="xs"
            variant="secondary"
            data-row-fix-start=""
            isBusy={row.isStarting}
            onClick={row.fix}
          >
            <FixIcon size={ICON_SIZE.row} aria-hidden />
            {ITEM_WORK_WORDS.verb.fix}
          </Button>
        </span>
      )}
      {isUnread ? (
        <StateDot
          state="unread"
          label="Unread"
          className="pointer-events-none absolute left-0 top-[18px] -translate-y-1/2"
        />
      ) : null}
      {entry.fix?.kind === 'fixed' && !hasLine ? (
        <span className="absolute bottom-1 right-2">
          <RowFixDiffLink sessionId={sessionId} entry={entry} commit={entry.fix.commit} />
        </span>
      ) : null}
      {selection !== null && (
        <SelectionCheckbox
          checked={selection.isChecked}
          label={selectLabel}
          onToggle={selection.onToggle}
          className="absolute left-2.5 top-2"
        />
      )}
    </div>
  );
};
