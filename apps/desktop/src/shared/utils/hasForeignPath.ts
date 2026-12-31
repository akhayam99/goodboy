import { OUTSIDE_PATH } from './OUTSIDE_PATH';

type Params = {
  readonly text: string;
  readonly known: string;
};

export const hasForeignPath = ({ text, known }: Params): boolean =>
  [...text.matchAll(OUTSIDE_PATH)].some(([path]) => !known.includes(path));
