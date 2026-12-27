import type { GhTokenStatus } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { useAppStore } from '../../../../store';
import { IntegrationConnectedRow } from '../../components/IntegrationConnectedRow';

type Props = {
  readonly status: GhTokenStatus;
};

export const AllWorkspacesRow = ({ status }: Props) => {
  const clearGithubToken = useAppStore((state) => state.clearGithubToken);

  if (status.mode === 'pat') {
    return (
      <IntegrationConnectedRow
        provider="github"
        primary={status.user ?? 'an unknown user'}
        secondary="With a token"
        disconnectDescription="Deletes the all-workspaces GitHub key. Workspace keys and the gh CLI login stay."
        onDisconnect={async () => {
          await clearGithubToken({ workspaceId: null });
        }}
      />
    );
  }

  return (
    <div className="flex min-w-0 items-center gap-tight rounded-lg bg-subtle px-default py-2">
      <IntegrationGlyph provider="github" size={ICON_SIZE.control} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-meta text-foreground">
          {status.user ?? 'an unknown user'}
        </span>
        <span className="truncate text-meta text-muted-foreground">
          Signed in with the GitHub CLI. Run gh auth logout to sign out
        </span>
      </div>
    </div>
  );
};
