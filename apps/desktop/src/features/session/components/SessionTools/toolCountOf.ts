import type { ToolCount } from './ToolCount';
import type { RailToolId } from './sessionTools';

type Params = {
  readonly pane: RailToolId;
  readonly portsInUse: number;
  readonly hasAttention: boolean;
};

export const toolCountOf = ({ pane, portsInUse, hasAttention }: Params): ToolCount | null => {
  if (pane !== 'monitoring' || (portsInUse === 0 && !hasAttention)) {
    return null;
  }
  return { count: portsInUse, tone: hasAttention ? 'warning' : 'neutral' };
};
