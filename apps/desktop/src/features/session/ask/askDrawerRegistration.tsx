import { Suspense } from 'react';
import type { DrawerRegistration } from '../../../store/slices/drawer/drawerRegistration';
import { lazyNamed } from '../../../shared/lib/lazyNamed';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';
import { AskPane } from './components/AskPane';

const WorkspaceAskHost = lazyNamed({
  load: () => import('./components/WorkspaceAskHost'),
  pick: ({ WorkspaceAskHost }) => WorkspaceAskHost,
});

export const askDrawerRegistration: DrawerRegistration<'ask'> = {
  kind: 'ask',
  render: ({ drawer, closeDrawer }) =>
    drawer.sessionId === null ? (
      <Suspense fallback={<PlaceSkeleton shape="drawer" label="Loading the question" />}>
        <WorkspaceAskHost onClose={closeDrawer} />
      </Suspense>
    ) : (
      <AskPane key={drawer.sessionId} sessionId={drawer.sessionId} onClose={closeDrawer} />
    ),
};
