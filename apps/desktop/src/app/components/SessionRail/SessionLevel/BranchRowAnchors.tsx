import type { SessionId } from '@goodboy/types';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { PutOnBranchPopover } from '../../../../features/session/components/TaskPlacement/PutOnBranchPopover';

type Props = {
  readonly sessionId: SessionId;
  readonly row: MountRowView;
};

const ANCHOR = <span aria-hidden className="block h-0 w-px" />;

export const BranchRowAnchors = ({ sessionId, row }: Props) => {
  return (
    <div data-worktree-anchors="" className="flex h-0 min-w-0 items-start pl-5">
      {row.branch === '' || !row.isAttached ? null : (
        <PutOnBranchPopover
          sessionId={sessionId}
          mountId={row.mountId}
          projectId={row.projectId}
          branch={row.branch}
          anchor={ANCHOR}
        />
      )}
    </div>
  );
};
