import { formatError } from '@goodboy/ui';
import { CONFIRM_REFUSED_REASON } from '../../../features/auto/CONFIRM_REFUSED_REASON';
import { currentDelegationDecisionPort } from '../../../features/auto/delegationDecisionPort';
import { LEAD_NOT_READY } from '../../../features/auto/LEAD_NOT_READY';
import type { SliceDeps } from '../../slice-types';
import { startWrites } from './startWrites';
import type { BrowserLend, BrowserStart, BrowserWorkParams } from './types';

export const settleStart = ({ set, get }: SliceDeps) => {
  const writes = startWrites({ set });
  return async ({ sessionId }: BrowserWorkParams): Promise<void> => {
    const start = get().browserStarts[sessionId];
    if (start?.step !== 'waiting' || start.tabId === null) {
      return;
    }
    const { delegationId, tabId } = start;
    const isOwnStart = (): boolean => {
      const current = get().browserStarts[sessionId];
      return current?.delegationId === delegationId && current.generation === start.generation;
    };
    const drop = (): void => {
      if (isOwnStart()) {
        writes.drop({ sessionId, delegationId });
      }
    };
    const put = ({ step, error }: Pick<BrowserStart, 'step' | 'error'>): void => {
      if (isOwnStart()) {
        writes.put({ sessionId, start: { ...start, step, error } });
      }
    };
    const takeBackOwn = async (): Promise<void> => {
      if (get().browserLends[sessionId]?.[tabId]?.generation === start.generation) {
        await get().takeBackBrowserTab({ tabId, sessionId });
      }
    };
    const noteOpened = ({ generation }: Pick<BrowserLend, 'generation'>): void => {
      const agentId = (get().autoTreeViews[sessionId] ?? [])
        .flatMap((view) => view.delegations)
        .find((delegation) => delegation.id === delegationId)?.childAgentId;
      if (agentId === undefined) {
        return;
      }
      void get().noteBrowserOpened({
        sessionId,
        agentId,
        tabId,
        generation,
        site: start.site,
        at: Date.now(),
      });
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
        await takeBackOwn();
        return;
      }
      drop();
      if (result === 'confirmed') {
        noteOpened({ generation: lend.generation });
      }
      if (result === 'lost') {
        await takeBackOwn();
      }
    } catch (error) {
      put({ step: 'failed', error: formatError(error) });
      return;
    }
    await get().loadAutoTrees({ sessionId });
  };
};
