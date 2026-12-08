import { AgentsCardInset } from '../AgentsCardInset';
import { AgentsCardSegment, type AgentsCardSegmentSpec } from './AgentsCardSegment';

type Props = {
  readonly segments: ReadonlyArray<AgentsCardSegmentSpec>;
};

export const AgentsCardStrip = ({ segments }: Props) => (
  <div aria-hidden data-agents-strip="" className="min-w-0">
    <AgentsCardInset className="flex h-1 gap-1">
      {segments.map((segment) => (
        <AgentsCardSegment key={segment.key} segment={segment} />
      ))}
    </AgentsCardInset>
  </div>
);
