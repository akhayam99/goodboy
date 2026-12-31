import { browserFailureText } from '../../../features/browser/browserFailureText';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lendStart } from './lendStart';
import { startWrites } from './startWrites';
import type { BrowserStart, StartWorkParams } from './types';

type PutParams = Pick<BrowserStart, 'step' | 'tabId' | 'error'>;

export const returnStart = ({ set, get }: SliceDeps) => {
  return async (params: StartWorkParams): Promise<void> => {
    const { sessionId, openTab, ...shared } = params;
    const { delegationId, url, site } = shared;
    const start = get().browserStarts[sessionId];
    if (start?.delegationId !== delegationId || start.step !== 'waiting' || start.tabId === null) {
      return;
    }
    const lend = get().browserLends[sessionId]?.[start.tabId];
    if (lend?.generation !== start.generation || !lend.isInsecure) {
      return;
    }
    const claimed = browserLendWrites.starts.claim({
      key: browserLendWrites.startKey({ sessionId }),
    });
    const put = ({ step, tabId, error }: PutParams): void =>
      startWrites({ set }).put({
        sessionId,
        start: { ...shared, step, tabId, generation: null, error },
      });
    put({ step: 'opening', tabId: start.tabId, error: null });
    await get().takeBackBrowserTab({ tabId: start.tabId, sessionId });
    if (!claimed.isCurrent()) {
      return;
    }
    let tabId: string;
    try {
      tabId = await openTab({ sessionId, url, site });
    } catch (error) {
      if (claimed.isCurrent()) {
        put({ step: 'failed', tabId: null, error: browserFailureText({ error }) });
      }
      return;
    }
    if (!claimed.isCurrent()) {
      return;
    }
    await lendStart({ set, get })({ ...shared, sessionId, tabId, claimed });
  };
};
