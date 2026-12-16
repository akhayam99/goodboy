import type { Answer } from './answer';
import type { ArgKind } from './argKind';
import type { ResolvedArgs } from './resolvedArgs';

export type TouchedId = {
  readonly kind: ArgKind;
  readonly id: string;
};

export type InverseCall = {
  readonly args: ResolvedArgs;
};

export type StepOutcome =
  | {
      readonly isOk: true;
      readonly touched: ReadonlyArray<TouchedId>;
      readonly inverse?: InverseCall;
      readonly answer?: Answer;
    }
  | { readonly isOk: false; readonly reason: string };
