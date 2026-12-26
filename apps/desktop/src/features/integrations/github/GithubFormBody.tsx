import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { IntegrationGlyph } from '../../../shared/components/IntegrationGlyph';
import { useAppStore } from '../../../store';
import { GithubConnect } from '../../connect/tools/GithubConnect';
import { GithubTokenConnect } from '../../connect/tools/GithubTokenConnect';
import { IntegrationConnectedRow } from '../components/IntegrationConnectedRow';
import { isGithubConnected } from './isGithubConnected';
import { useGithubConnection } from './useGithubConnection';

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly onConnected?: () => void;
  readonly shouldAutoFocus?: boolean;
};

export const GithubFormBody = ({ workspaceId, onConnected, shouldAutoFocus = false }: Props) => {
  const { status } = useGithubConnection({ workspaceId });
  const globalStatus = useAppStore((state) => state.githubStatus);
  const clearGithubToken = useAppStore((state) => state.clearGithubToken);
  const isConnected = isGithubConnected({ statuses: [status, globalStatus] });
  const [isConnecting, setIsConnecting] = useState(!isConnected);
  const [isOther, setIsOther] = useState(false);

  if (!isConnected && !isConnecting) {
    setIsConnecting(true);
  }

  const done = () => {
    setIsConnecting(false);
    setIsOther(false);
    onConnected?.();
  };

  if (isOther) {
    return (
      <GithubTokenConnect
        workspaceId={workspaceId}
        repo={null}
        need="read"
        why="Another account, for this workspace only"
        hasHead
        isFlat={false}
        shouldTakeFocus
        onDone={done}
        onClose={() => setIsOther(false)}
      />
    );
  }

  if (isConnecting) {
    return (
      <GithubConnect
        workspaceId={workspaceId}
        repo={null}
        right={null}
        why={null}
        hasHead
        isFlat={false}
        shouldTakeFocus={shouldAutoFocus}
        shouldAskAtOnce={shouldAutoFocus}
        onDone={done}
        onClose={null}
      />
    );
  }

  if (status?.scoped === true) {
    return (
      <IntegrationConnectedRow
        provider="github"
        primary={`Connected as ${status.user ?? 'an unknown user'}`}
        badge="This workspace"
        disconnectDescription="Deletes this workspace's key. The gh CLI stays signed in."
        onDisconnect={async () => {
          await clearGithubToken({ workspaceId });
        }}
      />
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-tight rounded-lg bg-subtle px-default py-2">
      <IntegrationGlyph provider="github" size={ICON_SIZE.control} />
      <span className="min-w-0 flex-1 truncate text-ui text-foreground">
        {status?.user ?? globalStatus?.user ?? 'Signed in'}
      </span>
      {workspaceId === null ? null : (
        <Button size="sm" variant="quiet" onClick={() => setIsOther(true)}>
          Use another account here
        </Button>
      )}
    </div>
  );
};
