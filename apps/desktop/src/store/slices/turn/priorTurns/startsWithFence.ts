import { fenceOf } from './fenceOf';

type Params = {
  readonly text: string;
};

export const startsWithFence = ({ text }: Params): boolean =>
  fenceOf({ line: text.split('\n', 1)[0] ?? '' }) !== null;
