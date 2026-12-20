import { useAppStore } from '../../store';
import { browserHost } from './browserHost';
import { isTabGone } from './isTabGone';
import type { BrowserPaneModel, CommandTabRow } from './types';

type Params = {
  readonly row: CommandTabRow;
  readonly model: BrowserPaneModel;
};

export const closeCommandTab = async ({ row, model }: Params): Promise<void> => {
  if (row.sessionId === model.sessionId) {
    model.close({ tab: row.tab });
    return;
  }
  const { sessionId, tab } = row;
  const liveId = useAppStore.getState().browserLiveTabs[sessionId]?.[tab.id];
  try {
    if (liveId !== undefined) {
      await browserHost.close({ tabId: liveId }).catch((failure: unknown) => {
        if (!isTabGone({ error: failure })) {
          throw failure;
        }
      });
    }
    const isDone = await useAppStore.getState().closeBrowserTab({ sessionId, tabId: tab.id });
    if (!isDone) {
      throw new Error('tab-not-saved');
    }
  } catch (failure) {
    model.showError({ error: failure });
  }
};
