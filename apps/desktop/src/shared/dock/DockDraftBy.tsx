import type { DockReader } from './dockTypes';

type Props = {
  readonly readBy: DockReader;
  readonly sources: string;
};

export const DockDraftBy = ({ readBy, sources }: Props) => (
  <span className="text-meta text-muted-foreground">
    {`Draft by ${readBy.label}, from ${sources}`}
  </span>
);
