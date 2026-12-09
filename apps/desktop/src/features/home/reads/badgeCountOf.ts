import type { WidgetSize } from '../grid/homeWidgets';

type Params = {
  readonly count: number;
  readonly size: WidgetSize;
  readonly isLoading: boolean;
};

export const badgeCountOf = ({ count, size, isLoading }: Params): number =>
  isLoading || size === 'S' ? 0 : count;
