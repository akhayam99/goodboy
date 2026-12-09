import type { FitColumn } from '@goodboy/ui';

export const MONITOR_COLUMNS = [
  { key: 'icon', track: '1.5rem', minPx: 24, priority: 10, isRequired: true },
  { key: 'name', track: 'minmax(6.5rem, 1fr)', minPx: 104, priority: 10, isRequired: true },
  { key: 'up', track: '3.5rem', minPx: 56, priority: 2 },
  { key: 'cpu', track: '3.5rem', minPx: 56, priority: 5 },
  { key: 'memory', track: '4rem', minPx: 64, priority: 4 },
  { key: 'command', track: 'minmax(8rem, 1.2fr)', minPx: 128, priority: 1 },
  { key: 'stop', track: '4.5rem', minPx: 72, priority: 3 },
  { key: 'actions', track: '2.5rem', minPx: 40, priority: 10, isRequired: true },
] as const satisfies ReadonlyArray<FitColumn>;
