import type { DrawerRegistration } from '../../../store/slices/drawer/drawerRegistration';
import { LeadNotesDrawer } from './LeadNotesDrawer';

export const leadNotesDrawerRegistration: DrawerRegistration<'lead-notes'> = {
  kind: 'lead-notes',
  render: ({ drawer, closeDrawer }) => (
    <LeadNotesDrawer sessionId={drawer.sessionId} onClose={closeDrawer} />
  ),
};
