import { alertSummaryOf } from '../../../monitoring/alertSummaryOf';
import type { MonitoringAlert } from '../../../monitoring/monitoringAlertsOf';
import type { MonitoringSignal } from '../../../monitoring/monitoringSignal';

type Params = {
  readonly monitoring: MonitoringSignal | null;
  readonly alerts: ReadonlyArray<MonitoringAlert>;
};

export const portsFactOf = ({ monitoring, alerts }: Params): string | null => {
  if (monitoring === null) {
    return null;
  }
  const { inUse, downPins } = monitoring;
  const inUseFact = inUse > 0 ? `${inUse} in use` : null;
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
