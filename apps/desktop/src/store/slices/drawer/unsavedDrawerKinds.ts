import type { DrawerKind } from './drawerKinds';

export const UNSAVED_DRAWER_KINDS: ReadonlySet<DrawerKind> = new Set<DrawerKind>([
  'lead-notes',
  'monitoring',
  'calendar-event',
  'calendar-add',
  'calendar-meeting',
  'calendar-meetings',
  'assistant',
]);
