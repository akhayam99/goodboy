import type { PlanInputStep } from '../../../features/commands/plan';

export type UtteranceRoute =
  | {
      readonly kind: 'steps';
      readonly steps: ReadonlyArray<PlanInputStep>;
      readonly isGuessed?: boolean;
    }
  | { readonly kind: 'clarify'; readonly question: string }
  | { readonly kind: 'notUnderstood' }
  | { readonly kind: 'notForMe' }
  | { readonly kind: 'failed'; readonly reason: string }
  | { readonly kind: 'unloaded' }
  | { readonly kind: 'looped' }
  | { readonly kind: 'stale' };
