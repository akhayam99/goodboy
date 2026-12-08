import type { SessionId, WorkspaceId } from '@goodboy/types';
import { EmptyLine } from '@goodboy/ui';
import { MountProjectAction } from '../../../session/components/SessionOverviewPane/ProjectMountRows/MountProjectAction';

type Props = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

export const NoBranchLine = ({ sessionId, workspaceId }: Props) => (
  <EmptyLine
    className="px-2"
    action={
      <MountProjectAction sessionId={sessionId} workspaceId={workspaceId} presentation="button" />
    }
  >
    No branch to run scripts on.
  </EmptyLine>
);
