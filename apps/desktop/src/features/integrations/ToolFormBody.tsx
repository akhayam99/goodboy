import type { WorkspaceId, WorkspaceIntegrationProvider } from '@goodboy/types';
import { useHeldConnect } from '../../shared/hooks/useHeldConnect';
import { useAppStore } from '../../store';
import { toolBindingOf } from '../../store/slices/integrations/toolBindingOf';
import { toolAccountOf } from '../connections/model/toolAccountOf';
import { ConnectTool } from '../connect/ConnectTool';
import { IntegrationConnectedRow } from './components/IntegrationConnectedRow';
import { disconnectDescriptionOf } from './disconnectDescriptionOf';

type Props = {
  readonly tool: WorkspaceIntegrationProvider;
  readonly workspaceId: WorkspaceId;
  readonly shouldAutoFocus?: boolean;
};

export const ToolFormBody = ({ tool, workspaceId, shouldAutoFocus = false }: Props) => {
  const binding = useAppStore((state) => toolBindingOf({ state, workspaceId, provider: tool }));
  const disconnectIntegration = useAppStore((state) => state.disconnectIntegration);
  const { isConnecting, release } = useHeldConnect({ isConnected: binding !== null });

  if (binding === null || isConnecting) {
    return (
      <ConnectTool
        workspaceId={workspaceId}
        tool={tool}
        hasHead={false}
        isFlat
        shouldTakeFocus={shouldAutoFocus}
        onDone={release}
      />
    );
  }

  const account = toolAccountOf({ binding });
  return (
    <IntegrationConnectedRow
      provider={tool}
      credentialId={binding.credentialId}
      primary={`Connected as ${account.who}`}
      secondary={account.where}
      disconnectDescription={disconnectDescriptionOf({ provider: tool })}
      onDisconnect={() => disconnectIntegration({ workspaceId, provider: tool })}
    />
  );
};
