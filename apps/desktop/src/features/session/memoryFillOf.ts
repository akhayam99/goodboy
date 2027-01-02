import type { ContextFill } from './contextFillOf';

const SHOWN_FROM_PERCENT = 70;

type Params = {
  readonly fill: ContextFill | null;
};

export const memoryFillOf = ({ fill }: Params): ContextFill | null =>
  fill === null || fill.percent < SHOWN_FROM_PERCENT ? null : fill;
