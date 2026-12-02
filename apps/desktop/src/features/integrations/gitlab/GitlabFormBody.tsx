import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { GitlabIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { ConnectForm } from '../components/ConnectForm';
import { IdentityHealthLine } from '../components/IdentityHealthLine';
import { IntegrationConnectedRow } from '../components/IntegrationConnectedRow';
import { disconnectDescriptionOf } from '../disconnectDescriptionOf';
import { normalizeHostUrl } from '../shared/normalizeHostUrl';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onConnected?: () => void;
  readonly shouldAutoFocus?: boolean;
  readonly hasHeaderDisconnect?: boolean;
};

const DEFAULT_HOST = 'https://gitlab.com';

export const GitlabFormBody = ({
  workspaceId,
  onConnected,
  shouldAutoFocus = false,
  hasHeaderDisconnect = false,
}: Props) => {
  const integrations = useAppStore(useShallow((s) => s.workspaceIntegrations[workspaceId] ?? []));
  const gitlab =
    integrations.find((i): i is GitlabIntegrationBinding => i.provider === 'gitlab') ?? null;
  const config = gitlab ? gitlab.config : null;
  const connectGitlab = useAppStore((s) => s.connectGitlab);
  const disconnectIntegration = useAppStore((s) => s.disconnectIntegration);

  const [host, setHost] = useState(DEFAULT_HOST);

  if (gitlab != null && config != null) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-2">
        <IdentityHealthLine workspaceId={workspaceId} binding={gitlab} />
        <IntegrationConnectedRow
          provider="gitlab"
          credentialId={gitlab?.credentialId ?? null}
          primary={`Connected as ${config.userName}`}
          secondary={config.host}
          disconnectDescription={disconnectDescriptionOf({ provider: 'gitlab' })}
          hasHeaderDisconnect={hasHeaderDisconnect}
          onDisconnect={() => disconnectIntegration({ workspaceId, provider: 'gitlab' })}
        />
      </div>
    );
  }

  return (
    <ConnectForm
      tokenId="gitlab-pat"
      tokenLabel="Personal API key"
      tokenPlaceholder="glpat-…"
      tokenLink={{
        label: 'Get a personal access token from GitLab',
        href: `${normalizeHostUrl({ input: host, fallback: DEFAULT_HOST })}/-/profile/personal_access_tokens`,
      }}
      credentialProvider="gitlab"
      config={{
        presentation: 'disclosure',
        disclosureLabel: 'Self-hosted GitLab',
        fields: [
          {
            id: 'gitlab-host',
            label: 'Host',
            placeholder: DEFAULT_HOST,
            value: host,
            onValueChange: setHost,
          },
        ],
      }}
      note={{
        label: 'Where your key goes',
        body: (
          <>
            <p>The read_api scope is enough.</p>
            <p>
              The key is kept in your keychain and sent only to GitLab. It never touches
              Goodboy&apos;s own servers.
            </p>
          </>
        ),
      }}
      shouldAutoFocus={shouldAutoFocus}
      onCredentialSelect={(credential) => {
        if (credential !== null && credential.account !== '') {
          setHost(credential.account);
        }
      }}
      onSubmit={async ({ token, credentialId }) => {
        await connectGitlab({
          workspaceId,
          host: normalizeHostUrl({ input: host, fallback: DEFAULT_HOST }),
          token,
          credentialId,
        });
        onConnected?.();
      }}
    />
  );
};
