import type { ArgKind } from '../argKind';
import { OBJECT_ARG_KINDS, type ObjectArgKind } from './objectArgKinds';

type Params = {
  readonly kind: ArgKind;
};

export const objectKindOf = ({ kind }: Params): ObjectArgKind | null =>
  OBJECT_ARG_KINDS.find((candidate) => candidate === kind) ?? null;
