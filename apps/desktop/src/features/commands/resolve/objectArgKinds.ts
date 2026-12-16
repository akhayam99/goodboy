import type { ArgKind } from '../argKind';

export const OBJECT_ARG_KINDS = [
  'session',
  'project',
  'branch',
  'pullRequest',
  'agent',
  'workflow',
  'meeting',
  'reminder',
  'script',
  'place',
  'setting',
  'model',
  'ask',
  'question',
  'lead',
  'workspace',
  'reviewThread',
  'worktree',
  'projectBranch',
  'reportAction',
  'thing',
  'artifact',
  'chat',
  'port',
  'mount',
  'terminalTab',
  'record',
] as const satisfies ReadonlyArray<ArgKind>;

export type ObjectArgKind = (typeof OBJECT_ARG_KINDS)[number];
