import { Suspense } from 'react';
import type { DrawerRegistration } from '../../store/slices/drawer/drawerRegistration';
import { PlaceSkeleton } from '../../shared/components/PlaceSkeleton';
import { lazyNamed } from '../../shared/lib/lazyNamed';

const AssistantPane = lazyNamed({
  load: () => import('./components/AssistantPane'),
  pick: ({ AssistantPane }) => AssistantPane,
});

export const assistantDrawerRegistration: DrawerRegistration<'assistant'> = {
  kind: 'assistant',
  render: ({ closeDrawer }) => (
    <Suspense fallback={<PlaceSkeleton shape="drawer" label="Opening Goodboy" />}>
      <AssistantPane onClose={closeDrawer} />
    </Suspense>
  ),
};
