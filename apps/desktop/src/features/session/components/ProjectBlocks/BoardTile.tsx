import { memo } from 'react';
import {
  Button,
  cn,
  DETAIL_LIFT_SHORTCUT,
  ROW_HOVER,
  StatusDot,
  tintClasses,
  Tooltip,
  useDetailSource,
} from '@goodboy/ui';
import { sessionPlace, useAppStore } from '../../../../store';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';
import { TRAIL_SLOT } from '../../../../shared/components/trailingSlot';
import { useMountRowMenu } from '../../hooks/useMountRowMenu';
import { MountRowMenuButton } from '../MountRowMenuButton';
import { boardRowCellsOf } from '../../central/board/boardRowCellsOf';
import { isTitleRepeated } from '../../central/board/isTitleRepeated';
import type { ActionCardModel } from '../../central/next/actionCardsOf';
import type { DockCardTool } from '../../dockCards/dockCardTool';
import { isDockCardOpen, openDockCard } from '../../dockCards/openDockCard';
import { useBranchRow } from './useBranchRow';
import { BoardBranchName } from './BoardBranchName';
import { BoardTileAction } from './BoardTileAction';
import { BoardTileFacts } from './BoardTileFacts';
import { useBoardContext } from './useBoardContext';

const NO_CARDS: ReadonlyArray<ActionCardModel> = [];

type Props = {
  readonly rowId: string;
};

const BoardTileView = ({ rowId }: Props) => {
  const {
    session,
    rowById,
    entryByRowId,
    runningByRowId,
    cardsByRowId,
    shownAskIds,
    newRowIds,
    now,
    permissionMount,
  } = useBoardContext();
  const navigate = useAppStore((state) => state.navigate);
  const entry = entryByRowId.get(rowId) ?? null;
  const row = rowById.get(rowId);
  const cardTool: DockCardTool | null =
    entry === null
      ? null
      : { kind: 'pull-request', sessionId: session.id, mountId: entry.fact.mountId };
  const drag = useDetailSource({
    detailKey: 'pull-request',
    title:
      entry === null
        ? ''
        : entry.fact.request === null
          ? entry.fact.branch
          : `${entry.fact.request.noun}${entry.fact.request.number} ${entry.fact.branch}`,
    isEnabled: cardTool !== null,
    isOpen: () => cardTool !== null && isDockCardOpen({ tool: cardTool }),
    onDrop: ({ target }) =>
      cardTool === null ? undefined : openDockCard({ tool: cardTool, target }),
  });
  const runningCount = runningByRowId.get(rowId) ?? 0;
  const branchRow = useBranchRow({
    sessionId: session.id,
    row,
    entry,
    runningCount,
    cards: cardsByRowId.get(rowId) ?? NO_CARDS,
    shownAskIds,
    isPermissionShown: permissionMount !== null && permissionMount.mountId === row?.mountId,
  });
  const title =
    row === undefined
      ? ''
      : row.branch === null
        ? boardRowCellsOf({
            row,
            entry,
            settledAt: null,
            now,
            runningCount,
            nextTitle: cardsByRowId.get(rowId)?.[0]?.title ?? null,
          }).title
        : row.branch;
  const openOverview = () =>
    navigate({
      to:
        entry === null
          ? sessionPlace({ sessionId: session.id })
          : branchTabPlaceOf({ sessionId: session.id, mountId: entry.fact.mountId, tab: 'pr' }),
    });
  const menu = useMountRowMenu({
    sessionId: session.id,
    mountId: entry === null ? null : entry.fact.mountId,
    anchorKey: `board-mount-${rowId}`,
    fallback: { name: title, openLabel: 'Open overview', onOpen: openOverview },
  });
  if (row === undefined || branchRow === null) {
    return null;
  }
  const openChanges = () => {
    if (entry === null) {
      return;
    }
    navigate({
      to: branchTabPlaceOf({ sessionId: session.id, mountId: entry.fact.mountId, tab: 'files' }),
    });
  };
  return (
    <div
      data-board-row={rowId}
      data-row={`board-mount-${rowId}`}
      onPointerDown={drag === null ? undefined : (event) => drag.start({ event })}
      onContextMenu={menu.onContextMenu}
      onKeyDown={(event) => {
        drag?.onKeyDown({ event });
        menu.onKeyDown(event);
      }}
      aria-keyshortcuts={drag === null ? undefined : DETAIL_LIFT_SHORTCUT}
      className={cn(
        'group/row relative flex min-h-14 min-w-0 items-center gap-tight rounded-md bg-nested px-3 py-2',
        ROW_HOVER,
      )}
    >
      <Button
        variant="quiet"
        role="link"
        data-card-handle=""
        aria-label={`Open ${title} overview`}
        onClick={openOverview}
        className="absolute inset-0 h-auto w-auto rounded-md px-0 hover:bg-transparent"
      />
      <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-baseline gap-tight">
          {newRowIds.has(rowId) ? (
            <Tooltip content="New since you last looked">
              <span data-board-new="" className="pointer-events-auto flex shrink-0 self-center">
                <StatusDot tone="primary" size="sm" />
              </span>
            </Tooltip>
          ) : null}
          {row.branch === null ? (
            <span className="min-w-0 truncate text-ui text-foreground">{title}</span>
          ) : (
            <BoardBranchName name={row.branch} />
          )}
        </span>
        {entry === null ? (
          branchRow.word === null ||
          isTitleRepeated({ title, word: branchRow.word.word }) ? null : (
            <span
              data-board-facts=""
              className="min-w-0 truncate text-meta tabular-nums text-muted-foreground"
            >
              <span data-board-word="" className={tintClasses(branchRow.word.tone).text}>
                {branchRow.word.word}
              </span>
            </span>
          )
        ) : (
          <BoardTileFacts
            rowId={rowId}
            title={title}
            word={branchRow.word}
            hoverFacts={branchRow.hoverFacts}
            onOpenChanges={openChanges}
          />
        )}
      </span>
      <span className="pointer-events-none relative flex min-w-0 shrink-0 items-center gap-tight text-meta">
        <BoardTileAction rowId={rowId} action={branchRow.action} caution={branchRow.caution} />
        {entry === null ? null : (
          <span data-board-actions="" className={cn(TRAIL_SLOT, 'pointer-events-auto row-actions')}>
            <MountRowMenuButton
              target={menu.target}
              projectName={entry.fact.projectName}
              branch={entry.fact.branch}
            />
          </span>
        )}
      </span>
    </div>
  );
};

export const BoardTile = memo(BoardTileView);
