import type { ProviderFailureClass } from '../providers/availability/types';

export const MAX_PROVIDER_MOVES = 2;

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
}>;

export const failoverVerdictOf = ({ isLocked, moves }: VerdictParams): FailoverVerdict =>
  isLocked || moves >= MAX_PROVIDER_MOVES ? 'hold' : 'move';

type ClassParams = Readonly<{
  failure: string | null | undefined;
}>;

export const failoverClassOf = ({ failure }: ClassParams): ProviderFailureClass | null =>
  PROVIDER_FAILOVER_CLASSES.find((candidate) => candidate === failure) ?? null;
