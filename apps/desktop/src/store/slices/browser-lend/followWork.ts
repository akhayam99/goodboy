import type { AutoPhase } from '@goodboy/db';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import type { BrowserWorkParams } from './types';

const OVER: ReadonlySet<AutoPhase> = new Set<AutoPhase>(['finished', 'stopping', 'stopped']);

export const followWork = ({ get }: SliceDeps) => {
  return ({ sessionId }: BrowserWorkParams): void => {
    const views = get().autoTreeViews[sessionId] ?? [];
    if (views.length === 0) {
      return;
    }
    const start = get().browserStarts[sessionId];
    const asked = views
      .flatMap((view) => view.delegations)
      .find((delegation) => delegation.id === start?.delegationId);
    if (
      start !== undefined &&
      start.step !== 'starting' &&
      asked !== undefined &&
      asked.state !== 'awaiting_confirm'
    ) {
      get().cancelBrowserStart({ sessionId, delegationId: start.delegationId });
    }
    if (!views.every((view) => OVER.has(view.tree.phase))) {
      return;
    }
    for (const lend of Object.values(get().browserLends[sessionId] ?? {})) {
      if (lend.state === 'lent' && !browserLendWrites.isTakingBack({ tabId: lend.tabId })) {
        void get().takeBackBrowserTab({ tabId: lend.tabId, sessionId });
      }
    }
  };
};
