import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { BitbucketIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { ConnectForm } from '../components/ConnectForm';
import { IdentityHealthLine } from '../components/IdentityHealthLine';
import { IntegrationConnectedRow } from '../components/IntegrationConnectedRow';
import { disconnectDescriptionOf } from '../disconnectDescriptionOf';
import { normalizeWorkspaceSlug } from './normalizeWorkspaceSlug';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onConnected?: () => void;
  readonly shouldAutoFocus?: boolean;
  readonly hasHeaderDisconnect?: boolean;
};

const TOKEN_URL = 'https://id.atlassian.com/manage-profile/security/api-tokens';

export const BitbucketFormBody = ({
  workspaceId,
  onConnected,
  shouldAutoFocus = false,
  hasHeaderDisconnect = false,
}: Props) => {
  const integrations = useAppStore(
    useShallow((state) => state.workspaceIntegrations[workspaceId] ?? []),
  );
  const bitbucket =
    integrations.find(
      (integration): integration is BitbucketIntegrationBinding =>
        integration.provider === 'bitbucket',
    ) ?? null;
  const connectBitbucket = useAppStore((state) => state.connectBitbucket);
  const disconnectIntegration = useAppStore((state) => state.disconnectIntegration);

  const [workspaceSlug, setWorkspaceSlug] = useState('');
  const [email, setEmail] = useState('');

  const normalizedSlug = normalizeWorkspaceSlug({ input: workspaceSlug });
  const trimmedEmail = email.trim();

  if (bitbucket != null) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-2">
        <IdentityHealthLine workspaceId={workspaceId} binding={bitbucket} />
        <IntegrationConnectedRow
          provider="bitbucket"
          credentialId={bitbucket?.credentialId ?? null}
          primary={`Connected as ${bitbucket.config.displayName ?? bitbucket.config.email}`}
          secondary={`bitbucket.org/${bitbucket.config.workspaceSlug}`}
          disconnectDescription={disconnectDescriptionOf({ provider: 'bitbucket' })}
          hasHeaderDisconnect={hasHeaderDisconnect}
          onDisconnect={() => disconnectIntegration({ workspaceId, provider: 'bitbucket' })}
        />
      </div>
    );
  }

  return (
    <ConnectForm
      tokenId="bitbucket-token"
      tokenLabel="Personal API key"
      tokenPlaceholder="ATATT…"
      tokenLink={{ label: 'Get an API token from Atlassian', href: TOKEN_URL }}
      credentialProvider="bitbucket"
      config={{
        presentation: 'after-token',
        fields: [
          {
            id: 'bitbucket-workspace',
            label: 'Workspace slug',
            placeholder: 'your-team',
            hint: 'The segment after bitbucket.org in a repository url. A full url works too.',
            value: workspaceSlug,
            onValueChange: setWorkspaceSlug,
          },
          {
            id: 'bitbucket-email',
            label: 'Account email',
            placeholder: 'you@your-team.com',
            type: 'email',
            value: email,
            onValueChange: setEmail,
          },
        ],
      }}
      isConfigComplete={normalizedSlug !== '' && trimmedEmail !== ''}
      note={{
        label: 'Bitbucket Cloud only',
        body: (
          <>
            <p>An older app password works too. Data Center and Server aren&apos;t supported.</p>
            <p>
              The secret is kept in your keychain and sent only to Bitbucket. It never touches
              Goodboy&apos;s own servers.
            </p>
          </>
        ),
      }}
      shouldAutoFocus={shouldAutoFocus}
      onCredentialSelect={(credential) => {
        if (credential !== null && credential.account !== '') {
          setEmail(credential.account);
        }
      }}
      onSubmit={async ({ token, credentialId }) => {
        await connectBitbucket({
          workspaceId,
          workspaceSlug: normalizedSlug,
          email: trimmedEmail,
          apiToken: token,
          credentialId,
        });
        onConnected?.();
      }}
    />
  );
};
