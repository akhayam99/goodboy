import type { ArgKind } from './argKind';

export type ArgSpec = {
  readonly kind: ArgKind;
  readonly isOptional?: boolean;
  readonly isScreenDefault?: boolean;
  readonly ownWords?: 'message' | 'goal';
  readonly choices?: ReadonlyArray<string>;
};
