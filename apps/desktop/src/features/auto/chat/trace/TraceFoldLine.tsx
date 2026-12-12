import { Button } from '@goodboy/ui';
import { AgentRowFrame } from '../AgentRowFrame';
import type { TraceFoldRow, TraceToggleParams } from './traceFoldTypes';
import { traceFoldWordOf } from './traceFoldWordOf';
import type { TraceRailPosition } from './traceTypes';

type Props = {
  readonly row: TraceFoldRow;
  readonly position: TraceRailPosition;
  readonly onToggle: (params: TraceToggleParams) => void;
};

export const TraceFoldLine = ({ row, position, onToggle }: Props) => (
  <AgentRowFrame position={position} mark={null} dataAttributes={{ 'data-trace-fold': row.key }}>
    <div className="flex min-w-0 items-baseline gap-tight">
      <span className="min-w-0 flex-1 text-meta text-muted-foreground">{row.label}</span>
      <Button
        variant="quiet"
        size="xs"
        aria-expanded={row.isOpen}
        onClick={() => onToggle({ key: row.key })}
      >
        {traceFoldWordOf({ row })}
      </Button>
    </div>
  </AgentRowFrame>
);
