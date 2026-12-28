import { pathSegmentsOf } from './pathSegmentsOf';

export type PathTails = ReadonlyMap<string, number>;

const SHORTEST_TAIL = 2;

type TailParams = {
  readonly segments: ReadonlyArray<string>;
  readonly length: number;
};

const tailKeyOf = ({ segments, length }: TailParams): string => segments.slice(-length).join('/');

type Params = {
  readonly texts: ReadonlyArray<string>;
};

export const pathTailsOf = ({ texts }: Params): PathTails => {
  const paths = new Map<string, ReadonlyArray<string>>();
  for (const text of texts) {
    const segments = pathSegmentsOf({ text });
    if (segments !== null) {
      paths.set(text, segments);
    }
  }
  const uses = new Map<string, number>();
  for (const segments of paths.values()) {
    for (let length = SHORTEST_TAIL; length <= segments.length; length += 1) {
      const key = tailKeyOf({ segments, length });
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  const tails = new Map<string, number>();
  for (const [text, segments] of paths) {
    let length = SHORTEST_TAIL;
    while (length < segments.length && (uses.get(tailKeyOf({ segments, length })) ?? 0) > 1) {
      length += 1;
    }
    tails.set(text, length);
  }
  return tails;
};
