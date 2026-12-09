import type { SegmentedTabOption } from '@goodboy/ui';
import type { MonitorSort } from './monitorItem';

export const MONITOR_SORT_OPTIONS = [
  { value: 'cpu', label: 'CPU' },
  { value: 'memory', label: 'Memory' },
  { value: 'new', label: 'Newest' },
  { value: 'name', label: 'Name' },
] as const satisfies ReadonlyArray<SegmentedTabOption<MonitorSort>>;
