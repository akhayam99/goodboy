import { FOCUS_RING } from './focusRing';

export const ROW_POINTER = 'select-none';

export const ROW_HOVER = `cursor-pointer ${ROW_POINTER} motion-safe:transition-colors hover:bg-hover`;

export const ROW_INTERACTIVE = `${ROW_HOVER} ${FOCUS_RING}`;
