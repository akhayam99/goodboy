export const THING_KINDS = ['session', 'workflow', 'meeting'] as const;

export type ThingKind = (typeof THING_KINDS)[number];

export type ThingRef = {
  readonly kind: ThingKind;
  readonly id: string;
};
