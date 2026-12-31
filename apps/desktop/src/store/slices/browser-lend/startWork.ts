import { browserFailureText } from '../../../features/browser/browserFailureText';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lendStart } from './lendStart';
import { startWrites } from './startWrites';
import type { BrowserStart, StartWorkParams } from './types';

type PutParams = Pick<BrowserStart, 'step'> & Partial<Pick<BrowserStart, 'error'>>;

export const startWork = ({ set, get }: SliceDeps) => {
  const writes = startWrites({ set });
  return async (params: StartWorkParams): Promise<void> => {
    const { sessionId, delegationId, openTab } = params;
    const before = get().browserStarts[sessionId];
    const isSame = before?.delegationId === delegationId;
    const { url, site } = isSame ? before : params;
    const { by, cover } = params;
    const shared = { delegationId, url, site, by, ...(cover !== undefined && { cover }) };
    if (isSame && before.step !== 'failed' && before.step !== 'offered') {
      return;
    }
    if (before !== undefined && !isSame) {
      get().cancelBrowserStart({ sessionId, delegationId: before.delegationId });
    }
    const claimed = browserLendWrites.starts.claim({
      key: browserLendWrites.startKey({ sessionId }),
    });
    const put = ({ step, error = null }: PutParams): void =>
      writes.put({
        sessionId,
        start: { ...shared, step, tabId: null, generation: null, error },
      });
    const keptTabId = isSame ? before.tabId : null;
    const isKept =
      keptTabId !== null &&
      Object.values(get().browserLiveTabs[sessionId] ?? {}).includes(keptTabId);
    put({ step: 'opening' });
    let tabId: string;
    try {
      tabId = isKept ? keptTabId : await openTab({ sessionId, url, site });
    } catch (error) {
      if (claimed.isCurrent()) {
        put({ step: 'failed', error: browserFailureText({ error }) });
      }
      return;
    }
    if (!claimed.isCurrent()) {
      return;
    }
    await lendStart({ set, get })({ ...shared, sessionId, tabId, claimed });
  };
};
