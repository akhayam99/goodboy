import { useEffect } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import type { StartWorkParams } from '../../../../store/slices/browser-lend/types';

type Params = {
  readonly sessionId: SessionId;
  readonly views: ReadonlyArray<AutoTreeView>;
};

const openOnDemand: StartWorkParams['openTab'] = async ({ sessionId, url, site }) =>
  (await import('../../../browser/openSiteTab')).openSiteTab({ sessionId, url, site });

export const useOfferedBrowserStart = ({ sessionId, views }: Params): void => {
  const offered = useAppStore((state) => {
    const start = state.browserStarts[sessionId];
    return start?.step === 'offered' ? start : null;
  });
  const startWork = useAppStore((state) => state.startBrowserWork);
  const isWaiting =
    offered !== null &&
    views.some((view) =>
      view.delegations.some(
        ({ id, state }) => id === offered.delegationId && state === 'awaiting_confirm',
      ),
    );

  useEffect(() => {
    if (!isWaiting || offered === null) {
      return;
    }
    const { delegationId, url, site, by, cover } = offered;
    void startWork({
      sessionId,
      delegationId,
      url,
      site,
      by,
      ...(cover !== undefined && { cover }),
      openTab: openOnDemand,
    });
  }, [isWaiting, offered, sessionId, startWork]);
};
