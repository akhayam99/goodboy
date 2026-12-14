import type { ToolCount } from './ToolCount';
import type { RailToolId } from './sessionTools';

type Params = {
  readonly pane: RailToolId;
  readonly itemCount: number;
  readonly hasAttention: boolean;
};

export const toolCountOf = ({ pane, itemCount, hasAttention }: Params): ToolCount | null => {
  if (pane !== 'monitoring' || (itemCount === 0 && !hasAttention)) {
    return null;
  }
  return { count: itemCount, tone: hasAttention ? 'warning' : 'neutral' };
};
