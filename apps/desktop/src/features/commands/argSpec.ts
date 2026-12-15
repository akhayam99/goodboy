import type { ArgKind } from './argKind';

export type ArgSpec = {
  readonly kind: ArgKind;
  readonly choices?: ReadonlyArray<string>;
};
