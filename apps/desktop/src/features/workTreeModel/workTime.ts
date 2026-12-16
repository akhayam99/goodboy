import type { DurationEstimate, EstimateTier } from '@goodboy/core/estimates';
import type { Fact } from '@goodboy/ui';
import { formatDuration } from '../../shared/utils/time/formatDuration';

export type WorkEstimate = {
  readonly lowMs: number;
  readonly midMs: number;
  readonly highMs: number;
  readonly isFallback: boolean;
  readonly basis: string;
};

export type WorkTime = {
  readonly label: string;
  readonly detail: string;
  readonly facts: ReadonlyArray<Fact>;
  readonly footnote: string | null;
  readonly progress: number | null;
  readonly headline: string;
  readonly note: string | null;
  readonly isMuchLonger: boolean;
  readonly isQuiet?: boolean;
};

const MINUTE_MS = 60_000;
const NARROW_BAND = 1.3;

type MsParams = {
  readonly ms: number;
};

const exactActiveTime = ({ ms }: MsParams): string => formatDuration({ durationMs: ms }) ?? '';

export const formatActiveTime = ({ ms }: MsParams): string => exactActiveTime({ ms });

const estimateMinutes = ({ ms }: MsParams): number => {
  const minutes = ms / MINUTE_MS;
  if (minutes <= 20) {
    return Math.max(1, Math.round(minutes));
  }
  return Math.round(minutes / 5) * 5;
};

const minutesLabel = ({ minutes }: { readonly minutes: number }): string => {
  if (minutes < 120) {
    return `${minutes}m`;
  }
  return `${Math.round(minutes / 30) / 2}h`;
};

const formatEstimateTime = ({ ms }: MsParams): string =>
  minutesLabel({ minutes: estimateMinutes({ ms }) });

type RangeParams = {
  readonly lowMs: number;
  readonly midMs: number;
  readonly highMs: number;
};

export const formatEstimateRange = ({ lowMs, midMs, highMs }: RangeParams): string => {
  if (highMs < 2 * MINUTE_MS) {
    return '<2m';
  }
  if (lowMs > 0 && highMs / lowMs < NARROW_BAND) {
    return `≈ ${formatEstimateTime({ ms: midMs })}`;
  }
  const low = estimateMinutes({ ms: lowMs });
  const high = estimateMinutes({ ms: highMs });
  if (low >= high) {
    return `≈ ${minutesLabel({ minutes: high })}`;
  }
  if (high < 120) {
    return `${low}-${high}m`;
  }
  return `${minutesLabel({ minutes: low })}-${minutesLabel({ minutes: high })}`;
};

const FALLBACK_TIERS: ReadonlySet<EstimateTier> = new Set<EstimateTier>([
  'model',
  'modelAnyWorkspace',
  'provider',
  'role',
]);

const isFallbackTier = ({ tier }: { readonly tier: EstimateTier }): boolean =>
  FALLBACK_TIERS.has(tier);

type EstimateParams = {
  readonly estimate: DurationEstimate;
  readonly basis: string;
};

export const workEstimateOf = ({ estimate, basis }: EstimateParams): WorkEstimate => ({
  lowMs: estimate.lowMs,
  midMs: estimate.midMs,
  highMs: estimate.highMs,
  isFallback: isFallbackTier({ tier: estimate.tier }),
  basis,
});

export const TIME_LEFT_SUFFIX = ' left';
