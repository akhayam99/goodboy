import { createLatestOnly, type LatestClaim } from '../../runtime/state-writes/latestOnly';

const latest = createLatestOnly();

export const limitStopReads = {
  claim: (): LatestClaim => latest.claim({ key: 'limit-stops' }),
};
