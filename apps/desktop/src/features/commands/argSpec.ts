import type { ArgKind } from './argKind';
import type { ScreenContext } from './plan';

export type ArgSpec = {
  readonly kind: ArgKind;
  readonly isOptional?: boolean;
  readonly isScreenDefault?: boolean;
  readonly fromScreen?: keyof Pick<ScreenContext, 'askKey'>;
  readonly ownWords?: 'message' | 'goal';
  readonly choices?: ReadonlyArray<string>;
};
