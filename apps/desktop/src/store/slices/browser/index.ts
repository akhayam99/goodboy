import { activateTab } from './activateTab';
import { askTabList } from './askTabList';
import { bindLiveTab } from './bindLiveTab';
import { clearTabListAsk } from './clearTabListAsk';
import { closeBrowserSessionTabs } from './closeBrowserSessionTabs';
import { closeStaleBrowserTabs } from './closeStaleBrowserTabs';
import { closeTab } from './closeTab';
import { endDraft } from './endDraft';
import { endVisit } from './endVisit';
import { forgetClosedTab } from './forgetClosedTab';
import { loadProjectPins } from './loadProjectPins';
import { keptSet } from './keptSet';
import { loadSessionTabs } from './loadSessionTabs';
import { loadWorkspaceTabs } from './loadWorkspaceTabs';
import { markElsewhere } from './markElsewhere';
import { unmarkElsewhere } from './unmarkElsewhere';
import { openTab } from './openTab';
import { pinTab } from './pinTab';
import { reorderTabs } from './reorderTabs';
import { setDevicePreset } from './setDevicePreset';
import { showPin } from './showPin';
import { unbindLiveTab } from './unbindLiveTab';
import { unpinTab } from './unpinTab';
import { updateTab } from './updateTab';
import { visitTab } from './visitTab';
import type { SliceDeps } from '../../slice-types';

export const createBrowserSlice = ({ set: writeState, get }: SliceDeps) => {
  const set = keptSet({ set: writeState });
  return {
    loadBrowserWorkspaceTabs: loadWorkspaceTabs({ set, get }),
    loadBrowserSessionTabs: loadSessionTabs({ set, get }),
    loadBrowserProjectPins: loadProjectPins({ set, get }),
    openBrowserTab: openTab({ set, get }),
    updateBrowserTab: updateTab({ set, get }),
    closeBrowserTab: closeTab({ set, get }),
    reorderBrowserTabs: reorderTabs({ set, get }),
    pinBrowserTab: pinTab({ set, get }),
    unpinBrowserTab: unpinTab({ set, get }),
    activateBrowserTab: activateTab({ set, get }),
    showBrowserPin: showPin({ set, get }),
    markBrowserTabElsewhere: markElsewhere({ set, get }),
    unmarkBrowserTabElsewhere: unmarkElsewhere({ set, get }),
    visitBrowserTab: visitTab({ set, get }),
    endBrowserVisit: endVisit({ set, get }),
    askBrowserTabList: askTabList({ set, get }),
    clearBrowserTabListAsk: clearTabListAsk({ set, get }),
    endBrowserDraft: endDraft({ set, get }),
    bindBrowserLiveTab: bindLiveTab({ set, get }),
    unbindBrowserLiveTab: unbindLiveTab({ set, get }),
    forgetClosedBrowserTab: forgetClosedTab({ set, get }),
    closeBrowserSessionTabs: closeBrowserSessionTabs({ set, get }),
    closeStaleBrowserTabs: closeStaleBrowserTabs({ set, get }),
    setBrowserDevicePreset: setDevicePreset({ set, get }),
  };
};
