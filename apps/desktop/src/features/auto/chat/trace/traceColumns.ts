import type { FitColumn } from '@goodboy/ui';

export type TraceColumnKey =
  'mark' | 'step' | 'role' | 'line' | 'model' | 'time' | 'cost' | 'state';

type TraceColumn = FitColumn & { readonly key: TraceColumnKey };

export const TRACE_COLUMNS: ReadonlyArray<TraceColumn> = [
  { key: 'mark', track: '16px', minPx: 16, priority: 100, isRequired: true },
  { key: 'step', track: '28px', minPx: 28, priority: 50 },
  { key: 'role', track: '96px', minPx: 96, priority: 40 },
  { key: 'line', track: 'minmax(0, 1fr)', minPx: 200, priority: 100, isRequired: true },
  { key: 'model', track: '120px', minPx: 120, priority: 10 },
  { key: 'time', track: '112px', minPx: 112, priority: 30 },
  { key: 'cost', track: '48px', minPx: 48, priority: 20 },
  { key: 'state', track: '72px', minPx: 72, priority: 60 },
];
