import type { DrawerRegistration } from '../../../store/slices/drawer/drawerRegistration';
import { PullRequestDock } from '.';

export const pullRequestDrawerRegistration: DrawerRegistration<'pull-request'> = {
  kind: 'pull-request',
  render: ({ drawer, closeDrawer }) => (
    <PullRequestDock
      key={drawer.payload.mountId}
      sessionId={drawer.sessionId}
      mountId={drawer.payload.mountId}
      onClose={closeDrawer}
    />
  ),
};
