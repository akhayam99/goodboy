import { tokenShapeOf } from './tokenShapeOf';
import type { TokenOwner, TokenShape } from './tokenShapes';

type Params = {
  readonly secret: string;
  readonly owner: TokenOwner;
};

type KeyRefusal =
  { readonly kind: 'foreign'; readonly shape: TokenShape } | { readonly kind: 'notAKey' };

const GAP = /\s/;

export const keyRefusalOf = ({ secret, owner }: Params): KeyRefusal | null => {
  if (GAP.test(secret)) {
    return { kind: 'notAKey' };
  }
  const shape = tokenShapeOf({ secret });
  if (shape === null || (shape.owner === owner && shape.refusal === undefined)) {
    return null;
  }
  return { kind: 'foreign', shape };
};
