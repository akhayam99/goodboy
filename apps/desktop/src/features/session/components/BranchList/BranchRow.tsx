import { memo } from 'react';
import {
  Button,
  cn,
  DETAIL_LIFT_SHORTCUT,
  ListGridRow,
  StatusDot,
  Tooltip,
  useDetailSource,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { branchTabPlaceOf } from '../../../branch/branchTabPlaceOf';
import { tabForFactOf } from '../../../branch/tabForFactOf';
import type { DockCardTool } from '../../dockCards/dockCardTool';
import { isDockCardOpen, openDockCard } from '../../dockCards/openDockCard';
import { branchWorkTabRegistration } from '../../branchWorkTabRegistration';
import { useMountRowMenu } from '../../hooks/useMountRowMenu';
import { MountRowMenuButton } from '../MountRowMenuButton';
import type { BranchListItem } from './branchListOf';
import { BranchName } from './BranchName';
import { BranchRowState, NOT_READ } from './BranchRowState';
import { branchReadOf } from './branchReadOf';
import { ReopenBranch } from './ReopenBranch';
import { useBranchListContext } from './useBranchListContext';
import { useBranchWords } from './useBranchWords';
import { useClosedBranch } from './useClosedBranch';

type Props = {
  readonly item: BranchListItem;
  readonly closed: MountRowView | null;
  readonly isGone: boolean;
};

const NEW_SINCE = 'New since you last looked';

const BranchRowView = ({ item, closed, isGone }: Props) => {
  const { row, entry } = item;
  const { fact } = entry;
  const { session, newRowIds, diffStatByPath } = useBranchListContext();
  const sessionId = session.id;
  const navigate = useAppStore((state) => state.navigate);
  const words = useBranchWords({ sessionId, row, entry });
  const closedWord = useClosedBranch({ sessionId, row: closed });
  const work = branchWorkTabRegistration.useWork({
    session,
    mountId: fact.mountId,
    mountPath: fact.mountPath,
  });
  const tool: DockCardTool = { kind: 'pull-request', sessionId, mountId: fact.mountId };
  const drag = useDetailSource({
    detailKey: 'pull-request',
    title:
      fact.request === null
        ? fact.branch
        : `${fact.request.noun}${fact.request.number} ${fact.branch}`,
    isEnabled: true,
    isOpen: () => isDockCardOpen({ tool }),
    onDrop: ({ target }) => openDockCard({ tool, target }),
  });
  const menu = useMountRowMenu({
    sessionId,
    mountId: fact.mountId,
    anchorKey: `board-mount-${item.id}`,
    projectId: fact.projectId,
    projectName: fact.projectName,
  });
  const stat = fact.mountPath === null ? undefined : diffStatByPath.get(fact.mountPath);
  const hasDiff = stat !== undefined && (stat.additions > 0 || stat.deletions > 0);
  const runs = work.counts?.runs ?? 0;
  const runsText = runs > 0 ? countNoun({ count: runs, one: 'run' }) : null;
  const read = branchReadOf({ entry });
  const stateText = closedWord ?? (read === 'failed' ? NOT_READ : words.word.word);
  const label = [
    fact.branch,
    fact.projectName,
    fact.request === null ? null : `${fact.request.noun}${fact.request.number}`,
    read === 'reading' ? 'Reading the branch' : stateText,
    read === 'read' && closedWord === null ? words.behind : null,
    hasDiff ? `${stat.additions} added, ${stat.deletions} removed` : null,
    runsText,
    newRowIds.has(item.id) ? NEW_SINCE : null,
  ]
    .filter((part) => part !== null && part !== '')
    .join(', ');
  return (
    <ListGridRow
      rowHeight={40}
      rowKey={`board-mount-${item.id}`}
      ariaLabel={label}
      dataAttributes={{
        'data-row': `board-mount-${item.id}`,
        'data-branch-row': item.id,
        'data-gone': isGone ? '' : undefined,
      }}
      keyShortcuts={drag === null ? undefined : DETAIL_LIFT_SHORTCUT}
      onSelect={() =>
        navigate({ to: tabForFactOf({ sessionId, mountId: fact.mountId, fact: words.fact }) })
      }
      onPointerDown={drag === null ? undefined : (event) => drag.start({ event })}
      onContextMenu={menu.onContextMenu}
      onKeyDown={(event) => {
        drag?.onKeyDown({ event });
        menu.onKeyDown(event);
      }}
      cells={{
        byKey: {
          branch: (
            <>
              <BranchName name={fact.branch} isQuiet={row.isSettled || isGone} />
              {newRowIds.has(item.id) ? (
                <Tooltip content={NEW_SINCE}>
                  <span data-branch-new="" className="flex shrink-0">
                    <StatusDot tone="primary" size="sm" />
                  </span>
                </Tooltip>
              ) : null}
            </>
          ),
          project: fact.projectName,
          files:
            stat === undefined || stat.files === null || stat.files === 0
              ? null
              : countNoun({ count: stat.files, one: 'file' }),
          runs:
            runsText === null ? null : (
              <span className="group-focus-within/row:invisible group-hover/row:invisible">
                {runsText}
              </span>
            ),
        },
      }}
      overlays={[
        {
          column: 'state',
          node: (
            <BranchRowState
              sessionId={sessionId}
              entry={entry}
              words={words}
              closedWord={closedWord}
            />
          ),
        },
        {
          column: 'changes',
          node:
            closed !== null && menu.target !== null ? (
              <ReopenBranch target={menu.target} branch={fact.branch} />
            ) : hasDiff ? (
              <Button
                variant="quiet"
                size="xs"
                isFlush
                data-branch-diff=""
                aria-label={`Open ${fact.branch} in Changes`}
                aria-description={`${stat.additions} added, ${stat.deletions} removed`}
                onClick={() =>
                  navigate({
                    to: branchTabPlaceOf({ sessionId, mountId: fact.mountId, tab: 'files' }),
                  })
                }
                className="grid grid-cols-[minmax(0,1fr)_44px] gap-tight font-normal tabular-nums"
              >
                <span className="text-right text-success">
                  {stat.additions === 0 ? null : `+${stat.additions}`}
                </span>
                <span className="text-right text-danger">
                  {stat.deletions === 0 ? null : `-${stat.deletions}`}
                </span>
              </Button>
            ) : null,
        },
        {
          column: 'runs',
          node: (
            <span data-branch-actions="" className={cn('row-actions flex')}>
              <MountRowMenuButton
                target={menu.target}
                related={menu.related}
                projectName={fact.projectName}
                branch={fact.branch}
              />
            </span>
          ),
        },
      ]}
    />
  );
};

export const BranchRow = memo(BranchRowView);
