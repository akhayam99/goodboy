import type { MonitorItem } from './monitorItem';

type Params = {
  readonly items: ReadonlyArray<MonitorItem>;
  readonly query: string;
};

export const filterMonitorItems = ({ items, query }: Params): ReadonlyArray<MonitorItem> => {
  const needle = query.trim().toLowerCase().replace(/^:/, '');
  if (needle === '') {
    return items;
  }
  return items.filter((item) =>
    [
      item.name,
      item.processName,
      String(item.pid),
      item.started?.where ?? '',
      item.mount?.branch ?? '',
      ...item.ports.map((row) => String(row.port)),
    ].some((text) => text.toLowerCase().includes(needle)),
  );
};
