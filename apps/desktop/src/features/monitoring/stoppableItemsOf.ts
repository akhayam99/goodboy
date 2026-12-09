import type { MonitorItem } from './monitorItem';

type Params = {
  readonly items: ReadonlyArray<MonitorItem>;
};

export const stoppableItemsOf = ({ items }: Params): ReadonlyArray<MonitorItem> =>
  items.filter((item) => item.kind !== 'agent');
