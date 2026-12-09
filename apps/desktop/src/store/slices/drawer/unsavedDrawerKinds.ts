import type { DrawerKind } from './drawerKinds';

export const UNSAVED_DRAWER_KINDS: ReadonlySet<DrawerKind> = new Set<DrawerKind>([
  'lead-notes',
  'lead-agents',
  'monitoring',
  'calendar-event',
  'calendar-more',
  'calendar-add',
  'calendar-meeting',
  'calendar-notes',
]);
