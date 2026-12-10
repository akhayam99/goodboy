import { Button } from '@goodboy/ui';
import type { MountId, SessionId } from '@goodboy/types';
import { useRevealRow } from '../../../../shared/hooks/useRevealRow';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { artifactBranchRowKeyOf } from '../../artifactBranchRowKeys';
import type { ArtifactBranchGroup, ArtifactBranchView } from '../../artifactListRows';
import { branchHeadLabelOf, branchHeadMarkOf } from '../../../session/branchHeadOf';
import type { ArtifactOpenParams } from './artifactBranchProps';
import { ArtifactStateGroup } from './ArtifactStateGroup';
import { ArtifactWorkGroup } from './ArtifactWorkGroup';
import type { BranchGroupFolds } from './useBranchGroupFolds';

type OpenBranchParams = {
  readonly mountId: MountId;
};

type RevealParams = {
  readonly rowId: string;
  readonly fromGroupKey: string;
};

type Props = {
  readonly view: ArtifactBranchView;
  readonly folds: BranchGroupFolds;
  readonly mounts: ReadonlyArray<MountRowView>;
  readonly sessionId: SessionId;
  readonly openPartsIds: ReadonlySet<string>;
  readonly onTogglePartsOf: (rowId: string) => void;
  readonly onOpenRow: (params: ArtifactOpenParams) => void;
  readonly onOpenBranch: (params: OpenBranchParams) => void;
  readonly canOpenBranch: (params: OpenBranchParams) => boolean;
};

const NO_BRANCH_NOTE = 'not tied to a branch';

type HeadingParams = {
  readonly group: ArtifactBranchGroup;
  readonly onOpenBranch: (params: OpenBranchParams) => void;
  readonly canOpenBranch: (params: OpenBranchParams) => boolean;
};

const headingOf = ({ group, onOpenBranch, canOpenBranch }: HeadingParams) => {
  const { head } = group;
  const mark = branchHeadMarkOf({ head });
  return {
    label: branchHeadLabelOf({ head }),
    mark: mark === null ? null : <span>{mark}</span>,
    action: (
      <>
        {head.kind === 'none' ? <span>{NO_BRANCH_NOTE}</span> : null}
        {head.kind === 'branch' && canOpenBranch({ mountId: head.branch.mountId }) ? (
          <Button
            variant="quiet"
            size="xs"
            onClick={() => onOpenBranch({ mountId: head.branch.mountId })}
          >
            Open branch
          </Button>
        ) : null}
      </>
    ),
  };
};

export const ArtifactBranchList = ({
  view,
  folds,
  mounts,
  sessionId,
  openPartsIds,
  onTogglePartsOf,
  onOpenRow,
  onOpenBranch,
  canOpenBranch,
}: Props) => {
  const { revealRow } = useRevealRow({ rowAttribute: 'data-row-key' });

  const reveal = ({ rowId, fromGroupKey }: RevealParams) => {
    const keys = view.groups
      .filter((group) => group.items.some((item) => item.row.id === rowId))
      .map((group) => group.key);
    const groupKey = keys[(keys.indexOf(fromGroupKey) + 1) % keys.length];
    if (groupKey === undefined || groupKey === fromGroupKey) {
      return;
    }
    folds.openGroup({ key: groupKey });
    revealRow({ rowKey: artifactBranchRowKeyOf({ groupKey, rowId }) });
  };

  return (
    <>
      {view.groups.map((group) => (
        <ArtifactWorkGroup
          key={group.key}
          group={group}
          mounts={mounts}
          sessionId={sessionId}
          isOpen={folds.openGroups.has(group.key)}
          openPartsIds={openPartsIds}
          heading={headingOf({ group, onOpenBranch, canOpenBranch })}
          fact={group.head.kind === 'branch' ? group.head.fact : null}
          onToggle={() => folds.toggleGroup({ key: group.key })}
          onReveal={reveal}
          onTogglePartsOf={onTogglePartsOf}
          onOpenRow={onOpenRow}
        />
      ))}
      {view.deleted.length === 0 ? null : (
        <ArtifactStateGroup
          group="deleted"
          rows={view.deleted}
          sessionId={sessionId}
          openPartsIds={openPartsIds}
          onTogglePartsOf={onTogglePartsOf}
          onOpenRow={onOpenRow}
        />
      )}
    </>
  );
};
