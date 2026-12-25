import { SquareArrowOutUpRight } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { ConnectForm } from '../components/ConnectForm';
import { IntegrationConnectedRow } from '../components/IntegrationConnectedRow';
import { GhMissingNotice } from './GithubAccountRows/GhMissingNotice';
import { useGithubConnection } from './useGithubConnection';
import { ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly workspaceId: WorkspaceId | null;
  readonly onConnected?: () => void;
  readonly shouldAutoFocus?: boolean;
};

const TOKEN_CREATE_URL = 'https://github.com/settings/tokens/new?scopes=repo&description=Goodboy';
const TOKEN_LIST_URL = 'https://github.com/settings/tokens';

export const GithubFormBody = ({ workspaceId, onConnected, shouldAutoFocus = false }: Props) => {
  const { status, refresh } = useGithubConnection({ workspaceId });
  const globalStatus = useAppStore((s) => s.githubStatus);
  const refreshGithubStatus = useAppStore((s) => s.refreshGithubStatus);
  const isGhMissing = (status ?? globalStatus)?.available === false;
  const setGithubToken = useAppStore((s) => s.setGithubToken);
  const clearGithubToken = useAppStore((s) => s.clearGithubToken);

  if (status?.scoped === true) {
    return (
      <IntegrationConnectedRow
        provider="github"
        primary={`Connected as ${status.user ?? 'an unknown user'}`}
        badge="Workspace key"
        disconnectDescription="Deletes this workspace's key. The gh CLI stays signed in."
        onDisconnect={async () => {
          await clearGithubToken({ workspaceId });
        }}
      />
    );
  }

  if (isGhMissing) {
    return (
      <GhMissingNotice
        onCheck={() => {
          refresh();
          void refreshGithubStatus();
        }}
      />
    );
  }

  return (
    <ConnectForm
      tokenLabel="Personal access token"
      tokenPlaceholder="ghp_…"
      tokenLink={{ label: 'Get one from GitHub', href: TOKEN_CREATE_URL }}
      guide={
        status?.user != null ? (
          <p className="text-meta text-muted-foreground">
            Already covered by the all-workspaces connection as {status.user}. A key pasted here
            overrides it for this workspace only.
          </p>
        ) : null
      }
      note={{
        label: 'Scopes needed',
        body: (
          <>
            The repo scope is enough.{' '}
            <a
              href={TOKEN_LIST_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
            >
              Configure SSO <SquareArrowOutUpRight size={ICON_SIZE.mark} aria-hidden />
            </a>{' '}
            if your org requires it.
          </>
        ),
      }}
      shouldAutoFocus={shouldAutoFocus}
      onSubmit={async ({ token }) => {
        await setGithubToken({ token, workspaceId });
        onConnected?.();
      }}
    />
  );
};
