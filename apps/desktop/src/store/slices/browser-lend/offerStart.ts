import type { SliceDeps } from '../../slice-types';
import { startWrites } from './startWrites';
import type { OfferStartParams } from './types';

export const offerStart = ({ set, get }: SliceDeps) => {
  return ({ sessionId, ...start }: OfferStartParams): void => {
    const before = get().browserStarts[sessionId];
    if (before !== undefined) {
      get().cancelBrowserStart({ sessionId, delegationId: before.delegationId });
    }
    startWrites({ set }).put({
      sessionId,
      start: {
        ...start,
        by: 'earlier',
        step: 'offered',
        tabId: null,
        generation: null,
        error: null,
      },
    });
  };
};
