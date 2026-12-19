import { browserTabCommands } from './browserTabCommands';
import { browserWrite } from './browserWrite';
import { browserWrites } from './browserWrites';
import { omitSession } from './omitSession';
import { visitsAfterClose } from './visitsAfterClose';
import type { SliceDeps } from '../../slice-types';
import type { CloseSessionTabsParams } from './types';

export const closeBrowserSessionTabs = ({ set, get }: SliceDeps) => {
  return async ({ sessionId, end = 'closed' }: CloseSessionTabsParams): Promise<void> => {
    await browserWrite({
      get,
      failureTitle: "Couldn't close the browser tabs",
      target: { sessionId },
      step: async () => {
        const { failed } = await browserTabCommands.closeSession({ sessionId });
        if (failed.length > 0) {
          throw new Error(`${failed.length} browser tabs did not close`);
        }
        await browserTabCommands.removeSessionRows({ sessionId });
      },
      commit: () => {
        browserWrites.loads.cancel({ key: browserWrites.sessionLoadKey({ sessionId }) });
        set((state) => ({
          browserSessionTabs: omitSession({ record: state.browserSessionTabs, sessionId }),
          browserActiveTab: omitSession({ record: state.browserActiveTab, sessionId }),
          browserShownPin: omitSession({ record: state.browserShownPin, sessionId }),
          browserVisitedTab: omitSession({
            record: visitsAfterClose({
              visits: state.browserVisitedTab,
              ownerSessionId: sessionId,
              tabId: null,
              end,
            }),
            sessionId,
          }),
          browserLiveTabs: omitSession({ record: state.browserLiveTabs, sessionId }),
          browserClosedTabs: omitSession({ record: state.browserClosedTabs, sessionId }),
        }));
      },
    });
  };
};
