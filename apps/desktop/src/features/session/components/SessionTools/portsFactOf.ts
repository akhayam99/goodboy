import { alertSummaryOf } from '../../../monitoring/alertSummaryOf';
import type { MonitoringAlert } from '../../../monitoring/monitoringAlertsOf';
import type { MonitoringSignal } from '../../../monitoring/monitoringSignal';

type Params = {
  readonly monitoring: MonitoringSignal | null;
  readonly itemCount: number;
  readonly alerts: ReadonlyArray<MonitoringAlert>;
};

export const portsFactOf = ({ monitoring, itemCount, alerts }: Params): string | null => {
  if (monitoring === null) {
    return null;
  }
  const { downPins } = monitoring;
  const inUseFact = itemCount > 0 ? `${itemCount} running` : null;
  const ports = downPins.map((port) => `:${port}`).join(', ');
  const down =
    downPins.length === 0
      ? null
      : downPins.length === 1
        ? `pinned port ${ports} is down`
        : `pinned ports ${ports} are down`;
  const attention = alertSummaryOf({
    alerts: alerts.filter((alert) => alert.kind !== 'pin-down'),
  });
  const parts = [inUseFact, down, attention].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(', ');
};
