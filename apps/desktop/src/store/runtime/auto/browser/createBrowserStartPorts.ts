import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import type { AppStore } from '../../../store';
import type { TabLend } from '../../../slices/browser-lend/types';
import type { AutoPorts, BrowserAskRead, SiteAnswer } from '../ports';

type Params = {
  readonly getState: () => AppStore;
};

export const createBrowserStartPorts = ({
  getState,
}: Params): Pick<
  AutoPorts,
  'readSiteAnswers' | 'refuseSite' | 'offerBrowserStart' | 'readBrowserAsk' | 'dropBrowserAsk'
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
  readBrowserAsk: async ({ sessionId, site, tabId }): Promise<BrowserAskRead> => {
    try {
      const lends = await invokeCommand<ReadonlyArray<TabLend>>('browser_tab_lends', {
        args: { sessionId },
      });
      const lend = lends.find((entry) => entry.tabId === tabId);
      if (lend !== undefined) {
        return lend.ask === null
          ? { kind: 'none' }
          : { kind: 'open', askId: lend.ask.id, label: lend.ask.label };
      }
      const answers = await invokeCommand<ReadonlyArray<SiteAnswer>>('browser_site_answers', {
        args: { sessionId },
      });
      return { kind: answers.some((entry) => entry.site === site) ? 'gone' : 'forgotten' };
    } catch (error) {
      console.warn('read the question of the browser tab failed', error);
      const seen = getState().browserLends[sessionId]?.[tabId]?.ask ?? null;
      return {
        kind: 'unread',
        seen: seen === null ? null : { askId: seen.id, label: seen.label },
      };
    }
  },
  dropBrowserAsk: async ({ sessionId, tabId }) => {
    const askId = getState().browserLends[sessionId]?.[tabId]?.ask?.id;
    if (askId !== undefined) {
      await getState().answerBrowserAsk({ tabId, sessionId, askId, isAllowed: false });
    }
  },
  offerBrowserStart: ({ sessionId, delegationId, url, site, isCovered }) => {
    getState().offerBrowserStart({ sessionId, delegationId, url, site, isCovered });
  },
});
