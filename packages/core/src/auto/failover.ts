import type { ProviderFailureClass } from '../providers/availability/types';

export const MAX_PROVIDER_MOVES = 2;

export const MAX_MODEL_REFUSAL_MOVES = 1;

export const MODEL_REFUSAL = 'model_not_available';

export type FailoverCause = ProviderFailureClass | typeof MODEL_REFUSAL;

export const PROVIDER_FAILOVER_CLASSES: ReadonlyArray<ProviderFailureClass> = [
  'authentication',
  'usage_limit',
  'rate_limit',
  'unreachable',
];

export type FailoverVerdict = 'move' | 'hold';

type VerdictParams = Readonly<{
  isLocked: boolean;
  moves: number;
  cause?: FailoverCause | null;
}>;

export const failoverVerdictOf = ({
  isLocked,
  moves,
  cause = null,
}: VerdictParams): FailoverVerdict => {
  const limit = cause === MODEL_REFUSAL ? MAX_MODEL_REFUSAL_MOVES : MAX_PROVIDER_MOVES;
  return isLocked || moves >= limit ? 'hold' : 'move';
};

type ClassParams = Readonly<{
  failure: string | null | undefined;
}>;

export const failoverClassOf = ({ failure }: ClassParams): ProviderFailureClass | null =>
  PROVIDER_FAILOVER_CLASSES.find((candidate) => candidate === failure) ?? null;

export const failoverCauseOf = ({ failure }: ClassParams): FailoverCause | null =>
  failure === MODEL_REFUSAL ? MODEL_REFUSAL : failoverClassOf({ failure });
