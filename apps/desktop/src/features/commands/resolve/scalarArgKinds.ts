import type { ArgKind } from '../argKind';

export const SCALAR_ARG_KINDS = [
  'text',
  'number',
  'money',
  'time',
  'choice',
  'file',
] as const satisfies ReadonlyArray<ArgKind>;

export type ScalarArgKind = (typeof SCALAR_ARG_KINDS)[number];
