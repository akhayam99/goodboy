import type { DrawerRegistration } from '../../../../../store/slices/drawer/drawerRegistration';
import { LeadAgentsDrawer } from './LeadAgentsDrawer';

export const leadAgentsDrawerRegistration: DrawerRegistration<'lead-agents'> = {
  kind: 'lead-agents',
  render: ({ drawer, closeDrawer }) => (
    <LeadAgentsDrawer
      sessionId={drawer.sessionId}
      rootAgentId={drawer.payload.rootAgentId}
      onClose={closeDrawer}
    />
  ),
};
