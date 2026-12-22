export const THING_KINDS = [
  'session',
  'project',
  'workflow',
  'meeting',
  'task',
  'pullRequest',
] as const;

export type ThingKind = (typeof THING_KINDS)[number];

export type ThingRef = {
  readonly kind: ThingKind;
  readonly id: string;
};
