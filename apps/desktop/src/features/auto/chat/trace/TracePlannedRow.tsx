import { TruncatedText } from '@goodboy/ui';
import type { TraceNode } from './traceTypes';

type Props = {
  readonly node: TraceNode;
};

export const TracePlannedRow = ({ node }: Props) => (
  <div
    data-trace-planned={node.step.label}
    className="flex min-w-0 items-center gap-2 px-3 py-1 text-meta"
  >
    <span className="shrink-0 tabular-nums text-faint-foreground">{node.step.label}</span>
    <TruncatedText className="min-w-0 flex-1 truncate text-muted-foreground" tooltip={node.title}>
      {node.title}
    </TruncatedText>
    <span className="shrink-0 text-faint-foreground">Waiting</span>
  </div>
);
