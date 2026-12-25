import { browserTabCommands } from './browserTabCommands';
import { tabOwnerOf } from './tabOwnerOf';
import { browserWrite } from './browserWrite';
import { browserWrites } from './browserWrites';
import { placeAfterClose } from './placeAfterClose';
import { pushClosedTab } from './pushClosedTab';
import { withoutDevicePreset } from './withoutDevicePreset';
import { withoutElsewhere } from './withoutElsewhere';
import { visitsAfterClose } from './visitsAfterClose';
import { withoutLiveTab } from './withoutLiveTab';
import type { SliceDeps } from '../../slice-types';
import type { CloseTabParams } from './types';

export const closeTab = ({ set, get }: SliceDeps) => {
  return ({ sessionId, tabId, returnToId }: CloseTabParams): Promise<boolean> =>
    browserWrite({
      get,
      failureTitle: "Couldn't close the tab",
      target: { sessionId },
      step: () => browserTabCommands.remove({ owner: tabOwnerOf({ sessionId }), id: tabId }),
      commit: () => {
        browserWrites.loads.cancel({ key: browserWrites.sessionLoadKey({ sessionId }) });
        set((state) => {
          const tabs = state.browserSessionTabs[sessionId] ?? [];
          const place = placeAfterClose({
            state,
            sessionId,
            tabId,
            returnToId: returnToId ?? null,
          });
          return {
            browserSessionTabs: {
              ...state.browserSessionTabs,
              [sessionId]: tabs.filter((tab) => tab.id !== tabId),
            },
            ...place,
            browserElsewhereTabs: withoutElsewhere({ tabs: state.browserElsewhereTabs, tabId }),
            browserVisitedTab: visitsAfterClose({
              visits: state.browserVisitedTab,
              ownerSessionId: sessionId,
              tabId,
              returnToId: tabs.some((tab) => tab.id === returnToId) ? returnToId : null,
            }),
            browserLiveTabs: withoutLiveTab({ live: state.browserLiveTabs, sessionId, tabId }),
            browserDevicePresets: withoutDevicePreset({
              presets: state.browserDevicePresets,
              tabId,
            }),
            browserClosedTabs:
              returnToId === undefined
                ? {
                    ...state.browserClosedTabs,
                    [sessionId]: pushClosedTab({
                      closed: state.browserClosedTabs[sessionId] ?? [],
                      tab: tabs.find((tab) => tab.id === tabId),
                    }),
                  }
                : state.browserClosedTabs,
          };
        });
      },
    });
};
