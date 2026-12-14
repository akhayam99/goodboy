import type { MonitorItem } from './monitorItem';

type Params = {
  readonly items: ReadonlyArray<MonitorItem>;
  readonly sessionId: string | null;
};

export const sessionMonitorItemsOf = ({ items, sessionId }: Params): ReadonlyArray<MonitorItem> =>
  sessionId === null ? [] : items.filter((item) => item.mount?.sessionId === sessionId);
