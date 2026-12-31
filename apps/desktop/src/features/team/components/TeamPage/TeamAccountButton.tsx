import { IconButton } from '@goodboy/ui';
import { SlidersHorizontal } from '@goodboy/ui/icons';
import { openIntegration } from '../../../integrations/openIntegration';

export const TeamAccountButton = () => (
  <IconButton
    icon={SlidersHorizontal}
    label="Slack account"
    onClick={() => openIntegration({ tool: 'slack' })}
  />
);
