import type { ArgKind } from '../argKind';
import { SCALAR_ARG_KINDS, type ScalarArgKind } from './scalarArgKinds';

type Params = {
  readonly kind: ArgKind;
};

export const scalarKindOf = ({ kind }: Params): ScalarArgKind | null =>
  SCALAR_ARG_KINDS.find((candidate) => candidate === kind) ?? null;
