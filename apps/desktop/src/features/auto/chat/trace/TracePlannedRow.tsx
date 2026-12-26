import { ICON_SIZE } from '@goodboy/ui';
import { Clock } from '@goodboy/ui/icons';
import { AgentRowFrame } from '../AgentRowFrame';
import { AgentRowHead } from '../AgentRowHead';
import { AgentRowNode } from '../AgentRowNode';
import type { TraceNode } from './traceTypes';

type Props = {
  readonly node: TraceNode;
  readonly waitText: string;
};

export const TracePlannedRow = ({ node, waitText }: Props) => (
  <AgentRowFrame
    mark={
      <AgentRowNode state="queued" ring={null}>
        <Clock size={ICON_SIZE.row} aria-hidden />
      </AgentRowNode>
    }
    dataAttributes={{ 'data-trace-planned': node.step.label }}
  >
    <AgentRowHead name="" task={node.title} time={waitText} isWaiting />
  </AgentRowFrame>
);
