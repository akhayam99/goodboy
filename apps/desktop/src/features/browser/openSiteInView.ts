import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { isSiteInView } from './isSiteInView';
import { openBeside } from './openBeside';

type Params = {
  readonly sessionId: SessionId;
  readonly url: string;
};

export const openSiteInView = async ({ sessionId, url }: Params): Promise<boolean> => {
  const outcome = await openBeside({
    sessionId,
    target: { kind: 'web', url },
    shouldReport: false,
  });
  return outcome === 'opened' && isSiteInView({ state: useAppStore.getState(), sessionId, url });
};
