import type { ObjectArgKind } from '../../commands/resolve/objectArgKinds';

export const FOCUS_KINDS: ReadonlySet<ObjectArgKind> = new Set<ObjectArgKind>([
  'session',
  'project',
  'branch',
  'pullRequest',
  'agent',
  'workflow',
  'meeting',
  'reminder',
  'task',
]);
