import type { FloatLineTone } from './floatViewOf';

export const FLOAT_DISMISS_MS = {
  done: 12_000,
  undone: 12_000,
  failed: 30_000,
} as const satisfies Record<FloatLineTone, number>;
