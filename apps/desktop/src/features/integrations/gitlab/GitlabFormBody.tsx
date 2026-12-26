import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { toolBindingOf } from '../../../store/slices/integrations/toolBindingOf';
import { ConnectTool } from '../../connect/ConnectTool';
import { IntegrationConnectedRow } from '../components/IntegrationConnectedRow';
import { disconnectDescriptionOf } from '../disconnectDescriptionOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onConnected?: () => void;
  readonly shouldAutoFocus?: boolean;
  readonly hasHeaderDisconnect?: boolean;
};

export const GitlabFormBody = ({
  workspaceId,
  onConnected,
  shouldAutoFocus = false,
  hasHeaderDisconnect = false,
}: Props) => {
  const binding = useAppStore((state) => toolBindingOf({ state, workspaceId, provider: 'gitlab' }));
  const disconnectIntegration = useAppStore((state) => state.disconnectIntegration);
  const [isConnecting, setIsConnecting] = useState(binding === null);

  if (binding === null && !isConnecting) {
    setIsConnecting(true);
  }

  if (binding?.provider !== 'gitlab' || isConnecting) {
    return (
      <ConnectTool
        workspaceId={workspaceId}
        tool="gitlab"
        shouldTakeFocus={shouldAutoFocus}
        onDone={() => {
          setIsConnecting(false);
          onConnected?.();
        }}
      />
    );
  }

  return (
    <IntegrationConnectedRow
      provider="gitlab"
      credentialId={binding.credentialId}
      primary={`Connected as ${binding.config.userName}`}
      secondary={binding.config.host}
      disconnectDescription={disconnectDescriptionOf({ provider: 'gitlab' })}
      hasHeaderDisconnect={hasHeaderDisconnect}
      onDisconnect={() => disconnectIntegration({ workspaceId, provider: 'gitlab' })}
    />
  );
};
