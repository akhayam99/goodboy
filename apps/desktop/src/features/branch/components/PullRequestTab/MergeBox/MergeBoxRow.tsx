import {
  ArrowUpToLine,
  Check,
  ChevronRight,
  CircleDashed,
  CircleQuestionMark,
  CircleX,
  GitBranch,
  GitCompareArrows,
  Hourglass,
  MessageSquare,
  TriangleAlert,
  UserPlus,
  type IconGlyph,
} from '@goodboy/ui/icons';
import type { ReactNode } from 'react';
import { ICON_SIZE, SelectableRow, cn, tintClasses } from '@goodboy/ui';
import type { BranchTab } from '../../../../../store/slices/navigation/types';
import { NAMES } from '../../../../../shared/utils/names';
import type { MergeBoxGlyph, MergeBoxRow as Row } from './mergeBox';

type OpenParams = {
  readonly tab: BranchTab;
};

type Props = {
  readonly row: Row;
  readonly verbs: ReactNode;
  readonly note?: string | null;
  readonly onOpen: (params: OpenParams) => void;
};

const GLYPH: Readonly<Record<MergeBoxGlyph, IconGlyph>> = {
  failing: CircleX,
  running: CircleDashed,
  unknown: CircleQuestionMark,
  comments: MessageSquare,
  fixes: Check,
  question: CircleQuestionMark,
  waiting: Hourglass,
  ask: UserPlus,
  conflicts: TriangleAlert,
  push: ArrowUpToLine,
  online: GitCompareArrows,
  rebasing: GitBranch,
};

const TAB_WORD: Readonly<Record<BranchTab, string>> = {
  pr: NAMES.pullRequest,
  comments: NAMES.comments,
  files: NAMES.changes,
  commits: 'Commits',
  checks: 'Checks',
  work: NAMES.runs,
};

export const MergeBoxRow = ({ row, verbs, note = null, onOpen }: Props) => {
  const Glyph = GLYPH[row.glyph];
  const detail = note ?? row.detail;
  const says = [row.title, detail].filter((part) => part !== null).join(', ');
  return (
    <div
      data-testid={`merge-row-${row.id}`}
      data-tone={row.tone}
      className="flex w-full min-w-0 flex-col @[560px]:flex-row @[560px]:items-center @[560px]:gap-tight"
    >
      <SelectableRow
        selected={false}
        ariaLabel={`${says}. Open ${TAB_WORD[row.opens]}`}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-tight px-3 py-2"
        onClick={() => onOpen({ tab: row.opens })}
      >
        <Glyph
          size={ICON_SIZE.control}
          aria-hidden
          className={cn('shrink-0', tintClasses(row.tone).icon)}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              'min-w-0 text-ui',
              row.tone === 'neutral' ? 'text-foreground' : tintClasses(row.tone).text,
            )}
          >
            {row.title}
          </span>
          {detail === null || detail === '' ? null : (
            <span className="min-w-0 text-meta text-muted-foreground">{detail}</span>
          )}
        </span>
        {verbs === null ? (
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className="shrink-0 text-faint-foreground"
          />
        ) : null}
      </SelectableRow>
      {verbs === null ? null : (
        <span
          data-slot="row-verbs"
          className="flex min-w-0 shrink-0 flex-wrap items-center gap-tight px-3 pb-2 @[560px]:py-0"
        >
          {verbs}
        </span>
      )}
    </div>
  );
};
