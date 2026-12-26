import { useEffect, useState } from 'react';
import { Eyebrow, RefreshIconButton, SkeletonRow } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useHeldConnect } from '../../../../shared/hooks/useHeldConnect';
import { useAppStore } from '../../../../store';
import type { GithubConnection } from '../useGithubConnection';
import { GithubConnect } from '../../../connect/tools/GithubConnect';
import { isGithubConnected } from '../isGithubConnected';
import { AllWorkspacesRow } from './AllWorkspacesRow';
import { WorkspaceRow } from './WorkspaceRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName?: string;
  readonly connection: GithubConnection;
};

export const GithubAccountRows = ({ workspaceId, workspaceName, connection }: Props) => {
  const status = useAppStore((state) => state.githubStatus);
  const refreshGithubStatus = useAppStore((state) => state.refreshGithubStatus);
  const [isChecking, setIsChecking] = useState(false);
  const isConnected = isGithubConnected({ statuses: [status, connection.status] });
  const { isConnecting, release } = useHeldConnect({
    isConnected: isConnected || status === null || !connection.isResolved,
  });

  useEffect(() => {
    if (status !== null) {
      return;
    }
    void refreshGithubStatus();
  }, [status, refreshGithubStatus]);

  const check = async () => {
    setIsChecking(true);
    try {
      await Promise.all([refreshGithubStatus(), connection.refresh()]);
    } finally {
      setIsChecking(false);
    }
  };

  if (status === null) {
    return <SkeletonRow label="Checking the GitHub connection" />;
  }

  if (isConnecting) {
    return (
      <GithubConnect
        workspaceId={null}
        repo={null}
        right={null}
        why={null}
        hasHead={false}
        isFlat={false}
        shouldTakeFocus={false}
        shouldAskAtOnce={false}
        onDone={release}
        onClose={null}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Eyebrow label="All workspaces" muted className="flex-1" />
          <RefreshIconButton
            label="Check the GitHub connection"
            isLoading={isChecking}
            onClick={() => void check()}
            className="size-6"
          />
        </div>
        {status.mode === 'absent' ? null : <AllWorkspacesRow status={status} />}
      </div>
      <div className="flex flex-col gap-2">
        <Eyebrow label={workspaceName ?? 'This workspace'} muted />
        <WorkspaceRow
          workspaceId={workspaceId}
          workspaceName={workspaceName ?? 'this workspace'}
          connection={connection}
        />
      </div>
    </div>
  );
};
