import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { FigmaRead } from './state';

export const figmaReadRequests = {
  latest: createLatestOnly(),
  inflight: new Map<string, Promise<FigmaRead | null>>(),
};
