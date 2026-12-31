import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { closeBrowserSaves } from '../../../slices/browser-lend/closeBrowserSaves';
import type { AppStore } from '../../../store';
import type { AutoPorts, SiteAnswer } from '../ports';

type Params = {
  readonly getState: () => AppStore;
};

export const createBrowserStartPorts = ({
  getState,
}: Params): Pick<
  AutoPorts,
  'readSiteAnswers' | 'refuseSite' | 'closeSaves' | 'offerBrowserStart'
> => ({
  readSiteAnswers: async ({ sessionId }) => {
    try {
      return await invokeCommand<ReadonlyArray<SiteAnswer>>('browser_site_answers', {
        args: { sessionId },
      });
    } catch (error) {
      console.warn('read the answers for the sites failed', error);
      return null;
    }
  },
  refuseSite: async ({ sessionId, site }) => {
    await invokeCommand<null>('browser_site_refuse', { args: { sessionId, site } });
  },
  closeSaves: ({ sessionId }) => closeBrowserSaves({ get: getState, sessionId }),
  offerBrowserStart: ({ sessionId, delegationId, url, site, by, cover }) => {
    getState().offerBrowserStart({
      sessionId,
      delegationId,
      url,
      site,
      by,
      ...(cover !== undefined && { cover }),
    });
  },
});
