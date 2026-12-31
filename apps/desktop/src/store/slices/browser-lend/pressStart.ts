import type { LatestClaim } from '../../runtime/state-writes/latestOnly';
import { browserLendWrites } from './browserLendWrites';
import type { StartWorkParams } from './types';

type PressedParams = StartWorkParams & {
  readonly pressed: LatestClaim;
};

type Params = {
  readonly start: (params: PressedParams) => Promise<void>;
};

export const pressStart = ({ start }: Params) => {
  return (params: StartWorkParams): Promise<void> => {
    const { sessionId, delegationId } = params;
    const pressed = browserLendWrites.works.claim({
      key: browserLendWrites.workKey({ sessionId, delegationId }),
    });
    return start({ ...params, pressed });
  };
};
