import type { DrawerRegistration } from '../../store/slices/drawer/drawerRegistration';
import { AssistantPane } from './components/AssistantPane';

export const assistantDrawerRegistration: DrawerRegistration<'assistant'> = {
  kind: 'assistant',
  render: ({ closeDrawer }) => <AssistantPane onClose={closeDrawer} />,
};
