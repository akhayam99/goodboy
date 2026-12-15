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
] as const;

export const SCALAR_ARG_KINDS = ['text', 'number', 'money', 'time', 'choice'] as const;

export type ObjectArgKind = (typeof OBJECT_ARG_KINDS)[number];

export type ScalarArgKind = (typeof SCALAR_ARG_KINDS)[number];

export type ArgKind = ObjectArgKind | ScalarArgKind;
