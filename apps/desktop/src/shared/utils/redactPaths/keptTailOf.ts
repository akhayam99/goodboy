import { isFileName } from './isFileName';

type Params = {
  readonly segments: ReadonlyArray<string>;
};

const ELIDED = '…';

export const keptTailOf = ({ segments }: Params): string => {
  const last = segments.at(-1);
  if (last === undefined) {
    return '';
  }
  if (!isFileName({ name: last })) {
    return `/${ELIDED}`;
  }
  return segments.length === 1 ? `/${last}` : `/${ELIDED}/${last}`;
};
