import { Fragment, useMemo, type ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { DiffLayoutMode } from '../../hooks/useDiffLayoutMode/diffLayoutMode';
import type { DiffCommentSide, DiffHunkLine, FileDiff } from '@goodboy/types';
import { windowRows } from '../../lib/windowRows';
import { wordMarksOf } from '../../lib/wordMarksOf';
import { GapRow } from './GapRow';
import type { useFileSides } from '../../hooks/useFileSides';
import type { DiffTokenMap } from '../../hooks/useDiffTokens';
import { LINE_PREFIX } from '../../lib/fileStatus';
import {
  EMPTY_SIDE_FILL,
  GUTTER_FILL,
  LINE_FILL,
  SELECTED_FILL,
  SELECTED_RAIL,
  SIGN_TEXT,
} from '../../lib/lineTone';
import { CodeText } from './CodeText';
import { DiffBlockRow } from './DiffBlockRow';
import { HunkHeader } from './HunkHeader';
import { LineGutter } from './LineGutter';

export type LineSpot = {
  readonly side: DiffCommentSide;
  readonly line: number;
};

export type LineSelection = {
  readonly side: DiffCommentSide;
  readonly lo: number;
  readonly hi: number;
};

type Props = {
  readonly file: FileDiff;
  readonly context: ReturnType<typeof useFileSides>;
  readonly onOpenInEditor: (() => void) | null;
  readonly layout: DiffLayoutMode;
  readonly wrap: boolean;
  readonly tokens: DiffTokenMap | null;
  readonly visibleLines: number;
  readonly canComment: boolean;
  readonly selection: LineSelection | null;
  readonly isRangeCommented: (side: DiffCommentSide, line: number) => boolean;
  readonly blocksAfter: (spot: LineSpot) => ReactNode;
  readonly onPress: (side: DiffCommentSide, line: number, extend: boolean) => void;
  readonly onHover: (side: DiffCommentSide, line: number) => void;
  readonly onActivate: (side: DiffCommentSide, line: number) => void;
};

type TextParams = {
  readonly line: DiffHunkLine;
  readonly hunkIndex: number;
  readonly isCopy?: boolean;
};

const UNIFIED_COLUMNS = 'grid-cols-[48px_48px_16px_minmax(0,1fr)]';
const SPLIT_COLUMNS = 'grid-cols-[44px_minmax(0,1fr)_44px_minmax(0,1fr)]';

const codeClass = (wrap: boolean): string =>
  cn(
    'min-w-0 pr-3 font-mono text-meta leading-5 text-foreground [tab-size:4]',
    wrap ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'whitespace-pre',
  );

const SIGN_CELL = 'select-none text-center font-mono text-meta leading-5';

const oldSpot = (line: DiffHunkLine | null): number | null =>
  line !== null && line.kind !== 'add' ? line.oldLine : null;

const newSpot = (line: DiffHunkLine | null): number | null =>
  line !== null && line.kind !== 'del' ? line.newLine : null;

export const DiffRows = ({
  file,
  context,
  onOpenInEditor,
  layout,
  wrap,
  tokens,
  visibleLines,
  canComment,
  selection,
  isRangeCommented,
  blocksAfter,
  onPress,
  onHover,
  onActivate,
}: Props) => {
  const isSplit = layout === 'split';
  const effectiveWrap = isSplit || wrap;
  const rows = useMemo(
    () => windowRows({ hunks: file.hunks, gaps: context.gaps, isSplit, visibleLines }),
    [file.hunks, context.gaps, isSplit, visibleLines],
  );
  const marks = useMemo(() => wordMarksOf({ file }), [file]);

  const isSelected = (side: DiffCommentSide, line: number | null): boolean =>
    line !== null &&
    selection !== null &&
    selection.side === side &&
    line >= selection.lo &&
    line <= selection.hi;

  const gutter = (
    side: DiffCommentSide,
    line: number | null,
    showPlus: boolean,
    className?: string,
  ) => (
    <LineGutter
      className={className}
      side={side}
      lineNumber={line}
      canComment={canComment}
      showPlus={showPlus}
      isSelected={isSelected(side, line)}
      onPress={onPress}
      onHover={onHover}
      onActivate={onActivate}
    />
  );

  const text = ({ line, hunkIndex, isCopy = false }: TextParams) => (
    <CodeText
      line={line}
      tokens={tokens}
      mark={marks.get(line) ?? null}
      isOfChange={hunkIndex >= 0}
      isCopy={isCopy}
    />
  );

  let rowIndex = 1;
  const nextIndex = () => {
    rowIndex += 1;
    return rowIndex;
  };

  const blockRow = (key: string, node: ReactNode, side: DiffCommentSide) => {
    if (node === null || node === false || node === undefined) {
      return null;
    }
    return (
      <DiffBlockRow
        key={key}
        node={node}
        side={side}
        rowIndex={nextIndex()}
        isSplit={isSplit}
        isPinned={!effectiveWrap}
        columns={isSplit ? SPLIT_COLUMNS : UNIFIED_COLUMNS}
      />
    );
  };

  return (
    <div
      role="grid"
      aria-label={`Changes in ${file.path}`}
      className={cn('flex flex-col', !effectiveWrap && 'w-max min-w-full')}
    >
      {rows.map((row) => {
        if (row.type === 'gap') {
          return (
            <GapRow
              key={`g${row.index}`}
              gap={row}
              hasNextHunk={row.index < file.hunks.length}
              hasPreviousHunk={row.index > 0}
              rowIndex={nextIndex()}
              isPending={context.pending.has(row.index)}
              hasError={context.errors.has(row.index)}
              retryDirection={context.errors.get(row.index) ?? 'all'}
              isTooLarge={context.sides?.isTooLarge === true}
              onExpand={context.expand}
              onOpenInEditor={onOpenInEditor}
            />
          );
        }
        if (row.type === 'header') {
          const { hunkIndex } = row;
          const index = nextIndex();
          return (
            <HunkHeader key={index} label={row.header} hunkIndex={hunkIndex} rowIndex={index} />
          );
        }
        if (row.type === 'line') {
          const { line } = row;
          const oldLine = oldSpot(line);
          const newLine = newSpot(line);
          const selected = isSelected('old', oldLine) || isSelected('new', newLine);
          const commented =
            (oldLine !== null && isRangeCommented('old', oldLine)) ||
            (newLine !== null && isRangeCommented('new', newLine));
          const oldBlocks = oldLine === null ? null : blocksAfter({ side: 'old', line: oldLine });
          const newBlocks = newLine === null ? null : blocksAfter({ side: 'new', line: newLine });
          const gutterFill = selected ? '' : GUTTER_FILL[line.kind];
          const oldGutterFill = cn(gutterFill, commented && SELECTED_RAIL);
          return (
            <Fragment key={`l${row.hunkIndex}-${row.rowIndex}`}>
              <div
                role="row"
                aria-rowindex={nextIndex()}
                data-line-kind={line.kind}
                className={cn(
                  'group/line grid',
                  UNIFIED_COLUMNS,
                  LINE_FILL[line.kind],
                  selected && SELECTED_FILL,
                  (selected || commented) && SELECTED_RAIL,
                )}
              >
                {gutter('old', oldLine, line.kind === 'del', oldGutterFill)}
                {gutter('new', newLine, true, gutterFill)}
                <div role="gridcell" aria-hidden className={cn(SIGN_CELL, SIGN_TEXT[line.kind])}>
                  {LINE_PREFIX[line.kind]}
                </div>
                <div role="gridcell" className={codeClass(effectiveWrap)}>
                  {text({ line, hunkIndex: row.hunkIndex })}
                </div>
              </div>
              {blockRow(`o${row.hunkIndex}-${row.rowIndex}`, oldBlocks, 'old')}
              {blockRow(`n${row.hunkIndex}-${row.rowIndex}`, newBlocks, 'new')}
            </Fragment>
          );
        }
        const { pair } = row;
        const oldLine = oldSpot(pair.old);
        const newLine = newSpot(pair.new);
        const oldBlocks = oldLine === null ? null : blocksAfter({ side: 'old', line: oldLine });
        const newBlocks = newLine === null ? null : blocksAfter({ side: 'new', line: newLine });
        const sideCells = (
          side: DiffCommentSide,
          line: DiffHunkLine | null,
          spot: number | null,
        ) => {
          const fill = line === null ? EMPTY_SIDE_FILL : LINE_FILL[line.kind];
          const gutterFill = line === null ? EMPTY_SIDE_FILL : GUTTER_FILL[line.kind];
          const selected = isSelected(side, spot);
          const commented = spot !== null && isRangeCommented(side, spot);
          return (
            <>
              {gutter(
                side,
                spot,
                true,
                cn(gutterFill, selected && SELECTED_FILL, (selected || commented) && SELECTED_RAIL),
              )}
              <div
                role="gridcell"
                className={cn(codeClass(true), 'flex', fill, selected && SELECTED_FILL)}
              >
                {line === null ? null : (
                  <>
                    <span
                      aria-hidden
                      className={cn('w-4 shrink-0 select-none text-center', SIGN_TEXT[line.kind])}
                    >
                      {LINE_PREFIX[line.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                      {text({
                        line,
                        hunkIndex: row.hunkIndex,
                        isCopy: side === 'old' && line.kind === 'context',
                      })}
                    </span>
                  </>
                )}
              </div>
            </>
          );
        };
        return (
          <Fragment key={`p${row.hunkIndex}-${row.rowIndex}`}>
            <div
              role="row"
              aria-rowindex={nextIndex()}
              className={cn('group/line grid', SPLIT_COLUMNS)}
            >
              {sideCells('old', pair.old, oldLine)}
              {sideCells('new', pair.new, newLine)}
            </div>
            {blockRow(`po${row.hunkIndex}-${row.rowIndex}`, oldBlocks, 'old')}
            {blockRow(`pn${row.hunkIndex}-${row.rowIndex}`, newBlocks, 'new')}
          </Fragment>
        );
      })}
    </div>
  );
};
