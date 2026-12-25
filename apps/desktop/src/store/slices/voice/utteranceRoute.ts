import type { PlanInputStep } from '../../../features/commands/plan';
import type { HelperFailure } from '../../../features/providers/failure/providerFailureTypes';

export type UtteranceRoute =
  | {
      readonly kind: 'steps';
      readonly steps: ReadonlyArray<PlanInputStep>;
      readonly isGuessed?: boolean;
    }
  | { readonly kind: 'clarify'; readonly question: string }
  | { readonly kind: 'notUnderstood' }
  | { readonly kind: 'notForMe' }
  | { readonly kind: 'failed'; readonly reason: string; readonly failure?: HelperFailure }
  | { readonly kind: 'unloaded' }
  | { readonly kind: 'looped' }
  | { readonly kind: 'stale' };
