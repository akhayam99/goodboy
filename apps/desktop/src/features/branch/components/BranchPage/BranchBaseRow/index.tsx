import type { SessionId } from '@goodboy/types';
import { DiffBaseBranchRow } from '../../../../diff/components/ChangesPage/DiffBaseBranchRow';
import type { BranchControls } from '../../../hooks/useBranchControls';
import { RebaseOntoRow } from '../../RebaseOntoRow';

type Props = {
  readonly sessionId: SessionId;
  readonly controls: Pick<
    BranchControls,
    | 'isChangingBase'
    | 'isChoosingRebaseBase'
    | 'projectId'
    | 'projectRoot'
    | 'projectBaseBranch'
    | 'mountId'
    | 'mountRepoRoot'
    | 'closeChangingBase'
    | 'closeChoosingRebaseBase'
  >;
  readonly ownBranch: string;
};

export const BranchBaseRow = ({ sessionId, controls, ownBranch }: Props) => {
  if (controls.isChangingBase && controls.projectId !== null) {
    return (
      <DiffBaseBranchRow
        projectId={controls.projectId}
        repoPath={controls.projectRoot}
        value={controls.projectBaseBranch}
        onDone={controls.closeChangingBase}
      />
    );
  }
  if (
    controls.isChoosingRebaseBase &&
    controls.mountId !== null &&
    controls.mountRepoRoot !== null
  ) {
    return (
      <RebaseOntoRow
        key={controls.mountId}
        sessionId={sessionId}
        mountId={controls.mountId}
        repoPath={controls.mountRepoRoot}
        ownBranch={ownBranch}
        onDone={controls.closeChoosingRebaseBase}
      />
    );
  }
  return null;
};
