import type { ProviderName, SessionId } from '@goodboy/types';
import type { PageTabOption, SegmentedTabOption } from '@goodboy/ui';

export type ImpactWindowId = 'last7' | 'last30' | 'all';
export type ImpactTab = 'overview' | 'spend' | 'agents';
export type ImpactMetricGroup = 'overview' | 'shipped' | 'flow' | 'efficiency';

export type ImpactScope =
  | { readonly kind: ImpactTab }
  | { readonly kind: 'provider'; readonly provider: ProviderName }
  | { readonly kind: 'session'; readonly sessionId: SessionId };

const DAY_MS = 86_400_000;

const IMPACT_WINDOW_DAYS = {
  last7: 7,
  last30: 30,
} satisfies Record<Exclude<ImpactWindowId, 'all'>, number>;

export const IMPACT_WINDOW_OPTIONS: ReadonlyArray<SegmentedTabOption<ImpactWindowId>> = [
  { value: 'last7', label: '7 days' },
  { value: 'last30', label: '30 days' },
  { value: 'all', label: 'All time' },
];

export const IMPACT_TAB_OPTIONS: ReadonlyArray<PageTabOption<ImpactTab>> = [
  { value: 'overview', label: 'Overview' },
  { value: 'spend', label: 'Spend' },
  { value: 'agents', label: 'Agents' },
];

type WindowParams = {
  readonly windowId: ImpactWindowId;
};

type WindowStartParams = WindowParams & {
  readonly nowMs: number;
};

type ScopeParams = {
  readonly scope: ImpactScope;
};

export const impactWindowMs = ({ windowId }: WindowParams): number | null =>
  windowId === 'all' ? null : IMPACT_WINDOW_DAYS[windowId] * DAY_MS;

export const impactWindowStart = ({ windowId, nowMs }: WindowStartParams): number | null => {
  const windowMs = impactWindowMs({ windowId });
  return windowMs === null ? null : nowMs - windowMs;
};

type TurnShareParams = {
  readonly part: number;
  readonly whole: number;
};

export const turnShareOf = ({ part, whole }: TurnShareParams): string | null =>
  whole === 0 ? null : `${Math.round((part / whole) * 100)}%`;

export type SavedImpactScope = ImpactScope | { readonly kind: 'efficiency' };

type SavedScopeParams = {
  readonly scope: SavedImpactScope | null | undefined;
};

export const impactScopeOf = ({ scope }: SavedScopeParams): ImpactScope => {
  if (scope == null) {
    return { kind: 'overview' };
  }
  switch (scope.kind) {
    case 'overview':
    case 'spend':
    case 'agents':
    case 'provider':
    case 'session':
      return scope;
    case 'efficiency':
      return { kind: 'spend' };
    default:
      return { kind: 'overview' };
  }
};

export const impactTabOf = ({ scope }: ScopeParams): ImpactTab =>
  scope.kind === 'provider' || scope.kind === 'session' ? 'spend' : scope.kind;
