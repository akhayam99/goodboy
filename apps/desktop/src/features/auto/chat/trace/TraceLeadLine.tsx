import type { ReactNode } from 'react';
import { AgentRowFrame } from '../AgentRowFrame';
import type { TraceRailPosition } from './traceTypes';
import { MessageSquare } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly text: ReactNode;
  readonly position: TraceRailPosition;
};

export const TraceLeadLine = ({ text, position }: Props) => (
  <AgentRowFrame
    position={position}
    mark={<MessageSquare size={ICON_SIZE.row} aria-hidden className="text-faint-foreground" />}
    dataAttributes={{ 'data-trace-lead': '' }}
  >
    <p className="min-w-0 text-ui text-muted-foreground">{text}</p>
  </AgentRowFrame>
);
