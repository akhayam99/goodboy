import { formatError } from '@goodboy/ui';
import { CONFIRM_REFUSED_REASON } from '../../../features/auto/CONFIRM_REFUSED_REASON';
import { currentDelegationDecisionPort } from '../../../features/auto/delegationDecisionPort';
import { LEAD_NOT_READY } from '../../../features/auto/LEAD_NOT_READY';
import type { SliceDeps } from '../../slice-types';
import { startWrites } from './startWrites';
import type { BrowserStart, BrowserWorkParams } from './types';

export const settleStart = ({ set, get }: SliceDeps) => {
  const writes = startWrites({ set });
  return async ({ sessionId }: BrowserWorkParams): Promise<void> => {
    const start = get().browserStarts[sessionId];
    if (start?.step !== 'waiting' || start.tabId === null) {
      return;
    }
    const { delegationId, tabId } = start;
    const drop = (): void => writes.drop({ sessionId, delegationId });
    const put = ({ step, error }: Pick<BrowserStart, 'step' | 'error'>): void => {
      if (get().browserStarts[sessionId]?.delegationId === delegationId) {
        writes.put({ sessionId, start: { ...start, step, error } });
      }
    };
    const lend = get().browserLends[sessionId]?.[tabId];
    if (lend === undefined || lend.generation !== start.generation) {
      drop();
      return;
    }
    if (!lend.isReady) {
      return;
    }
    put({ step: 'starting', error: null });
    try {
      const port = currentDelegationDecisionPort();
      if (port === null) {
        throw new Error(LEAD_NOT_READY);
      }
      const result = await port({ delegationId, decision: 'confirm', tabId, site: start.site });
      if (result === 'refused') {
        put({ step: 'failed', error: CONFIRM_REFUSED_REASON });
        await get().takeBackBrowserTab({ tabId, sessionId });
        return;
      }
      drop();
      if (result === 'lost') {
        await get().takeBackBrowserTab({ tabId, sessionId });
      }
    } catch (error) {
      put({ step: 'failed', error: formatError(error) });
      return;
    }
    await get().loadAutoTrees({ sessionId });
  };
};
