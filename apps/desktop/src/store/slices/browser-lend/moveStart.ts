import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lendStart } from './lendStart';
import { startWrites } from './startWrites';
import type { MoveStartParams } from './types';

export const moveStart = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, delegationId, site }: MoveStartParams): Promise<void> => {
    const start = get().browserStarts[sessionId];
    if (start?.delegationId !== delegationId || start.step !== 'waiting' || start.tabId === null) {
      return;
    }
    const { tabId, isCovered } = start;
    const lend = get().browserLends[sessionId]?.[tabId];
    if (lend?.generation !== start.generation || lend?.place !== site) {
      return;
    }
    const claimed = browserLendWrites.starts.claim({
      key: browserLendWrites.startKey({ sessionId }),
    });
    const url = `${site}/`;
    startWrites({ set }).put({
      sessionId,
      start: {
        delegationId,
        url,
        site,
        by: 'hand',
        isCovered,
        step: 'opening',
        tabId,
        generation: null,
        error: null,
      },
    });
    await lendStart({ set, get })({
      sessionId,
      delegationId,
      url,
      site,
      by: 'hand',
      isCovered,
      tabId,
      claimed,
    });
  };
};
