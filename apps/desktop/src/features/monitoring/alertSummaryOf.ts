import { countNoun } from '../../shared/utils/countNoun';
import type { MonitoringAlert } from './monitoringAlertsOf';

type Params = {
  readonly alerts: ReadonlyArray<MonitoringAlert>;
};

type KindParams = {
  readonly alerts: ReadonlyArray<MonitoringAlert>;
  readonly kind: MonitoringAlert['kind'];
};

const alertCountOf = ({ alerts, kind }: KindParams): number =>
  alerts.filter((alert) => alert.kind === kind).length;

export const alertSummaryOf = ({ alerts }: Params): string | null => {
  const worst = alerts[0];
  if (worst === undefined) {
    return null;
  }
  const count = alertCountOf({ alerts, kind: worst.kind });
  const isMany = count !== 1;
  switch (worst.kind) {
    case 'hot':
      return `${countNoun({ count, one: 'process', many: 'processes' })} ${isMany ? 'are' : 'is'} running hot`;
    case 'stuck':
      return `${countNoun({ count, one: 'process', many: 'processes' })} ${isMany ? 'look' : 'looks'} stuck`;
    case 'memory':
      return `${countNoun({ count, one: 'process', many: 'processes' })} ${isMany ? 'use' : 'uses'} over 2 GB`;
    case 'conflict':
      return count === 1
        ? `Port :${worst.port} is in use in another worktree`
        : `${count} ports are in use in other worktrees`;
    case 'pin-down':
      return count === 1 ? `Pinned port :${worst.port} is down` : `${count} pinned ports are down`;
    default: {
      const unreachable: never = worst;
      return unreachable;
    }
  }
};
