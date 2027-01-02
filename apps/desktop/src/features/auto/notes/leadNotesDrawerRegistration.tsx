import { Suspense } from 'react';
import { SkeletonRows } from '@goodboy/ui';
import type { DrawerRegistration } from '../../../store/slices/drawer/drawerRegistration';
import { lazyNamed } from '../../../shared/lib/lazyNamed';

const LeadNotesDrawer = lazyNamed({
  load: () => import('./LeadNotesDrawer'),
  pick: ({ LeadNotesDrawer }) => LeadNotesDrawer,
});

export const leadNotesDrawerRegistration: DrawerRegistration<'lead-notes'> = {
  kind: 'lead-notes',
  render: ({ drawer, closeDrawer }) => (
    <Suspense fallback={<SkeletonRows label="Opening the notes" />}>
      <LeadNotesDrawer sessionId={drawer.sessionId} onClose={closeDrawer} />
    </Suspense>
  ),
};
