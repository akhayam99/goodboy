import type { TraceSegment } from './traceTypes';

export type TraceNow = Readonly<{
  segmentKey: string;
}>;

type Params = {
  readonly segments: ReadonlyArray<TraceSegment>;
};

export const traceNowOf = ({ segments }: Params): TraceNow | null => {
  const segment = segments.find(({ model }) =>
    model.nodes.some((node) => node.state === 'running'),
  );
  return segment === undefined ? null : { segmentKey: segment.key };
};
