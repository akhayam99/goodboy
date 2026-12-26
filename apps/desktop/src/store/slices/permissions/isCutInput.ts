import { TURN_EVENT_CUT_MARK } from '@goodboy/types';

type Params = {
  readonly input: unknown;
};

export const isCutInput = ({ input }: Params): boolean => input === TURN_EVENT_CUT_MARK;
