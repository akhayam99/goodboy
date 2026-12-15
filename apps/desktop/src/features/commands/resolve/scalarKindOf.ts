import { SCALAR_ARG_KINDS, type ArgKind, type ScalarArgKind } from '../argKind';

type Params = {
  readonly kind: ArgKind;
};

export const scalarKindOf = ({ kind }: Params): ScalarArgKind | null =>
  SCALAR_ARG_KINDS.find((candidate) => candidate === kind) ?? null;
