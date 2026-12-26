import { ICON_SIZE } from '@goodboy/ui';
import { MessageSquare } from '@goodboy/ui/icons';
import { AgentRowFrame } from '../AgentRowFrame';

type Props = {
  readonly text: string;
};

export const TraceLeadLine = ({ text }: Props) => (
  <AgentRowFrame
    mark={<MessageSquare size={ICON_SIZE.row} aria-hidden className="text-faint-foreground" />}
    dataAttributes={{ 'data-trace-lead': '' }}
  >
    <p className="flex min-h-7 min-w-0 items-center text-ui wrap-anywhere text-muted-foreground">
      {text}
    </p>
  </AgentRowFrame>
);
