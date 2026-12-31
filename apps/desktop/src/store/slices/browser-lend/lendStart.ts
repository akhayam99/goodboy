import type { SessionId } from '@goodboy/types';
import { browserActFailureText } from '../../../features/browser/browserActFailureText';
import { browserLendFailureText } from '../../../features/browser/browserLendFailureText';
import { isSessionCovered } from '../../runtime/auto/browser/isSessionCovered';
import type { LatestClaim } from '../../runtime/state-writes/latestOnly';
import type { SliceDeps } from '../../slice-types';
import { isSiteRefused } from './isSiteRefused';
import { settleStart } from './settleStart';
import { startWrites } from './startWrites';
import type { BrowserStart } from './types';

type LendStartParams = Pick<BrowserStart, 'delegationId' | 'url' | 'site' | 'by' | 'isCovered'> & {
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly claimed: LatestClaim;
};

type PutParams = Pick<BrowserStart, 'step'> & Partial<Pick<BrowserStart, 'generation' | 'error'>>;

const UNSUPPORTED = { kind: 'refused', message: 'act-unsupported' };

export const lendStart = ({ set, get }: SliceDeps) => {
  const writes = startWrites({ set });
  return async (params: LendStartParams): Promise<void> => {
    const { sessionId, tabId, claimed, ...asked } = params;
    const { delegationId, site, by } = asked;
    const isCovered =
      asked.isCovered && (by === 'earlier' || isSessionCovered({ state: get(), sessionId }));
    const shared = { ...asked, isCovered };
    const put = ({ step, generation = null, error = null }: PutParams): void =>
      writes.put({ sessionId, start: { ...shared, step, tabId, generation, error } });
    const outcome = await get().lendBrowserTab({
      tabId,
      sessionId,
      site,
      start: by,
      isCovered,
    });
    const lend = get().browserLends[sessionId]?.[tabId];
    const isLent = lend?.origin === site;
    if (!claimed.isCurrent()) {
      if (isLent && get().browserStarts[sessionId] === undefined) {
        await get().takeBackBrowserTab({ tabId, sessionId });
      }
      return;
    }
    if (outcome.kind === 'refused' && isSiteRefused({ error: outcome.error })) {
      writes.drop({ sessionId, delegationId });
      return;
    }
    if (outcome.kind === 'refused') {
      put({ step: 'failed', error: browserLendFailureText({ error: outcome.error }) });
      return;
    }
    if (!isLent) {
      writes.drop({ sessionId, delegationId });
      return;
    }
    if (!lend.canAct) {
      put({ step: 'failed', error: browserActFailureText({ error: UNSUPPORTED }) });
      await get().takeBackBrowserTab({ tabId, sessionId });
      return;
    }
    put({ step: 'waiting', generation: lend.generation });
    await settleStart({ set, get })({ sessionId });
  };
};
