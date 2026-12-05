import type { ReactNode } from 'react';
import type { ProviderId } from '@goodboy/types';
import { StatusDot } from '@goodboy/ui';
import { AUTO_LABEL, AutoTriggerLabel } from './AutoTriggerLabel';
import { TriggerLabel } from './TriggerLabel';
import type { RecommendedRouting } from './recommendationSummary';
import type { RoutingTriggerLabel } from './routingSummary';

type Props = {
  readonly resolvedAuto: RecommendedRouting | null;
  readonly isAuto: boolean;
  readonly isChanged: boolean;
  readonly provider: ProviderId;
  readonly label: RoutingTriggerLabel;
  readonly budget: ReactNode;
};

export const RoutingTriggerContent = ({
  resolvedAuto,
  isAuto,
  isChanged,
  provider,
  label,
  budget,
}: Props) => (
  <span className="flex min-w-0 flex-1 items-center gap-2">
    {resolvedAuto?.label != null ? (
      <TriggerLabel
        provider={resolvedAuto.provider}
        label={resolvedAuto.label}
        prefix={AUTO_LABEL}
      />
    ) : isAuto ? (
      <AutoTriggerLabel />
    ) : (
      <TriggerLabel provider={provider} label={label} />
    )}
    {isChanged ? (
      <span data-routing-changed="" className="inline-flex shrink-0">
        <StatusDot tone="primary" size="sm" />
      </span>
    ) : null}
    {budget}
  </span>
);
