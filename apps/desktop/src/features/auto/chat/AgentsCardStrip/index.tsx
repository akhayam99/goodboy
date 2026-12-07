import { AgentsCardSegment, type AgentsCardSegmentSpec } from './AgentsCardSegment';

type Props = {
  readonly segments: ReadonlyArray<AgentsCardSegmentSpec>;
};

export const AgentsCardStrip = ({ segments }: Props) => (
  <div aria-hidden data-agents-strip="" className="flex h-1 min-w-0 gap-1 px-3">
    {segments.map((segment) => (
      <AgentsCardSegment key={segment.key} segment={segment} />
    ))}
  </div>
);
