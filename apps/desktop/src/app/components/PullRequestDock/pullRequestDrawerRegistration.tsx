import { Suspense } from 'react';
import type { DrawerRegistration } from '../../../store/slices/drawer/drawerRegistration';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';

const PullRequestDock = lazyNamed({
  load: () => import('.'),
  pick: ({ PullRequestDock }) => PullRequestDock,
});

export const pullRequestDrawerRegistration: DrawerRegistration<'pull-request'> = {
  kind: 'pull-request',
  render: ({ drawer, closeDrawer }) => (
    <Suspense
      key={drawer.payload.mountId}
      fallback={<PlaceSkeleton shape="drawer" label="Loading the pull request" />}
    >
      <PullRequestDock
        sessionId={drawer.sessionId}
        mountId={drawer.payload.mountId}
        onClose={closeDrawer}
      />
    </Suspense>
  ),
};
