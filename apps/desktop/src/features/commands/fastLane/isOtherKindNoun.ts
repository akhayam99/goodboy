import type { ArgKind } from '../argKind';
import { NOUN_KINDS } from '../resolve/nounKinds';

type Params = {
  readonly kind: ArgKind;
  readonly keys: ReadonlyArray<string>;
};

const ENTITY_KINDS: ReadonlySet<ArgKind> = new Set(Object.values(NOUN_KINDS).flat());

export const isOtherKindNoun = ({ kind, keys }: Params): boolean => {
  if (!ENTITY_KINDS.has(kind)) {
    return false;
  }
  const named = keys.flatMap((key) => {
    const kinds = NOUN_KINDS[key];
    return kinds === undefined ? [] : [kinds];
  });
  return named.length > 0 && named.every((kinds) => !kinds.includes(kind));
};
