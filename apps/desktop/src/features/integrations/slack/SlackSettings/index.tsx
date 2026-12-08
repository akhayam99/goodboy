import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { IntegrationConnectedRow } from '../../components/IntegrationConnectedRow';
import { disconnectDescriptionOf } from '../../disconnectDescriptionOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
  readonly hasHeaderDisconnect?: boolean;
};

export const SlackSettings = ({ workspaceId, slack, hasHeaderDisconnect = false }: Props) => {
  const disconnectIntegration = useAppStore((state) => state.disconnectIntegration);
  const config = slack.config;

  return (
    <IntegrationConnectedRow
      provider="slack"
      credentialId={slack.credentialId}
      primary={`Connected as ${config.userName ?? config.userId}`}
      secondary={config.teamName}
      disconnectDescription={disconnectDescriptionOf({ provider: 'slack' })}
      hasHeaderDisconnect={hasHeaderDisconnect}
      onDisconnect={() => disconnectIntegration({ workspaceId, provider: 'slack' })}
    />
  );
};
