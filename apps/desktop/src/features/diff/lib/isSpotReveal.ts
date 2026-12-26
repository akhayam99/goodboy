import type { DiffReveal } from '../components/DiffView/types';

type Params = {
  readonly reveal: DiffReveal;
};

export const isSpotReveal = ({ reveal }: Params): boolean =>
  reveal.threadId !== null || reveal.line !== null || reveal.spot !== undefined;
