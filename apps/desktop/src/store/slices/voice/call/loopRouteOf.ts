import type { UtteranceRoute } from '../utteranceRoute';

export type StepsResult = 'next' | 'wait' | 'over' | UtteranceRoute;

type Params = {
  readonly value: StepsResult;
};

export const loopRouteOf = ({ value }: Params): UtteranceRoute | null =>
  typeof value === 'object' ? value : null;
