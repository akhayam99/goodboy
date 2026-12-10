import { formatMemory } from './formatMemory';
import type { MonitoringAlert } from './monitoringAlertsOf';

type Params = {
  readonly alert: MonitoringAlert;
  readonly where: string | null;
};

type SubjectParams = {
  readonly name: string;
  readonly where: string | null;
};

const alertSubjectOf = ({ name, where }: SubjectParams): string =>
  where === null || where === '' ? name : `${name} in ${where}`;

export const alertTextOf = ({ alert, where }: Params): string => {
  switch (alert.kind) {
    case 'hot':
      return `${alertSubjectOf({ name: alert.name, where })} has used ${Math.round(alert.cpuPercent)}% of a core for ${alert.minutes} ${alert.minutes === 1 ? 'minute' : 'minutes'}`;
    case 'stuck':
      return `${alertSubjectOf({ name: alert.name, where })} looks stuck`;
    case 'memory':
      return `${alertSubjectOf({ name: alert.name, where })} uses ${formatMemory({ bytes: alert.bytes })}`;
    case 'conflict':
      return alert.others === 1
        ? `Port :${alert.port} is also in use in another worktree`
        : `Port :${alert.port} is also in use in ${alert.others} other worktrees`;
    case 'pin-down':
      return `Pinned port :${alert.port} is down`;
    default: {
      const unreachable: never = alert;
      return unreachable;
    }
  }
};
