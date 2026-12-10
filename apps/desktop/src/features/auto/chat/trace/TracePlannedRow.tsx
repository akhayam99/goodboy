import { ICON_SIZE } from '@goodboy/ui';
import { Clock } from '@goodboy/ui/icons';
import { TraceFrame } from './TraceFrame';
import { TraceNode } from './TraceNode';
import type { TraceNode as TraceNodeModel, TraceRailPosition } from './traceTypes';

type Props = {
  readonly node: TraceNodeModel;
  readonly position: TraceRailPosition;
  readonly waitText: string;
};

export const TracePlannedRow = ({ node, position, waitText }: Props) => (
  <TraceFrame
    position={position}
    mark={
      <TraceNode state="queued">
        <Clock size={ICON_SIZE.row} aria-hidden />
      </TraceNode>
    }
    dataAttributes={{ 'data-trace-planned': node.step.label }}
  >
    <div className="flex min-w-0 items-baseline gap-tight">
      <span className="min-w-0 flex-1 text-ui text-muted-foreground">{node.title}</span>
      <span className="shrink-0 text-meta text-faint-foreground">{waitText}</span>
    </div>
  </TraceFrame>
);
