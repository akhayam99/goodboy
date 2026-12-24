import { browserActFailureText } from '../../../features/browser/browserActFailureText';
import { browserFailureText } from '../../../features/browser/browserFailureText';
import { browserLendFailureText } from '../../../features/browser/browserLendFailureText';
import { openSiteTab } from '../../../features/browser/openSiteTab';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { settleStart } from './settleStart';
import type { BrowserStart, StartWorkParams } from './types';
import { withoutStart, withStart } from './withStart';

type PutParams = Pick<BrowserStart, 'step'> &
  Partial<Pick<BrowserStart, 'tabId' | 'generation' | 'error'>>;

const UNSUPPORTED = { kind: 'refused', message: 'act-unsupported' };

export const startWork = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, delegationId, url, site }: StartWorkParams): Promise<void> => {
    const before = get().browserStarts[sessionId];
    const isSame = before?.delegationId === delegationId;
    if (isSame && before.step !== 'failed') {
      return;
    }
    if (before !== undefined && !isSame) {
      get().cancelBrowserStart({ sessionId, delegationId: before.delegationId });
    }
    const claimed = browserLendWrites.starts.claim({
      key: browserLendWrites.startKey({ sessionId }),
    });
    const put = ({ step, tabId = null, generation = null, error = null }: PutParams): void =>
      set((state) => ({
        browserStarts: withStart({
          starts: state.browserStarts,
          sessionId,
          start: { delegationId, url, site, step, tabId, generation, error },
        }),
      }));
    const keptTabId = isSame ? before.tabId : null;
    const isKept =
      keptTabId !== null &&
      Object.values(get().browserLiveTabs[sessionId] ?? {}).includes(keptTabId);
    put({ step: 'opening' });
    let tabId: string;
    try {
      tabId = isKept ? keptTabId : await openSiteTab({ sessionId, url, site });
    } catch (error) {
      if (claimed.isCurrent()) {
        put({ step: 'failed', error: browserFailureText({ error }) });
      }
      return;
    }
    if (!claimed.isCurrent()) {
      return;
    }
    const outcome = await get().lendBrowserTab({ tabId, sessionId, site });
    const lend = get().browserLends[sessionId]?.[tabId];
    const isLent = lend?.state === 'lent' && lend.origin === site;
    if (!claimed.isCurrent()) {
      if (isLent && get().browserStarts[sessionId] === undefined) {
        await get().takeBackBrowserTab({ tabId, sessionId });
      }
      return;
    }
    if (outcome.kind === 'refused') {
      put({ step: 'failed', tabId, error: browserLendFailureText({ error: outcome.error }) });
      return;
    }
    if (!isLent) {
      set((state) => ({
        browserStarts: withoutStart({ starts: state.browserStarts, sessionId, delegationId }),
      }));
      return;
    }
    if (!lend.canAct) {
      put({ step: 'failed', tabId, error: browserActFailureText({ error: UNSUPPORTED }) });
      await get().takeBackBrowserTab({ tabId, sessionId });
      return;
    }
    put({ step: 'waiting', tabId, generation: lend.generation });
    await settleStart({ set, get })({ sessionId });
  };
};
