import { OBJECT_ARG_KINDS, type ArgKind, type ObjectArgKind } from '../argKind';

type Params = {
  readonly kind: ArgKind;
};

export const objectKindOf = ({ kind }: Params): ObjectArgKind | null =>
  OBJECT_ARG_KINDS.find((candidate) => candidate === kind) ?? null;
