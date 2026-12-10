import { TruncatedText } from '@goodboy/ui';
import { TraceGridRow } from './TraceGridRow';
import { TraceNodeMark } from './TraceNodeMark';
import { TraceStateWord } from './TraceStateWord';
import type { TraceNode } from './traceTypes';

type Props = {
  readonly node: TraceNode;
};

export const TracePlannedRow = ({ node }: Props) => (
  <div data-trace-planned={node.step.label} className="min-w-0">
    <TraceGridRow
      cells={{
        mark: <TraceNodeMark state="queued" label="Waiting" />,
        step: node.step.label,
        line: (
          <TruncatedText className="block text-ui text-muted-foreground" tooltip={node.title}>
            {node.title}
          </TruncatedText>
        ),
        state: <TraceStateWord state="queued" label="Waiting" />,
      }}
    />
  </div>
);
