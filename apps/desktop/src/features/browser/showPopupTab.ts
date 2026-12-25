import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { browserPaneRequests } from './browserPaneRequests';
import { closeOrphanTab } from './closeOrphanTab';
import { rowOfLiveTab } from './rowOfLiveTab';
import type { BrowserTabFacts } from './types';

type Params = {
  readonly facts: BrowserTabFacts;
  readonly hostSessionId: SessionId;
};

export const showPopupTab = async ({ facts, hostSessionId }: Params): Promise<void> => {
  const { sessionId, id: tabId, openerId } = facts;
  const isSaved = await useAppStore
    .getState()
    .openBrowserTab({ sessionId, tabId, url: facts.url, title: facts.title });
  if (browserPaneRequests.ended.has(tabId)) {
    return;
  }
  if (!isSaved) {
    await closeOrphanTab({ sessionId, liveId: tabId });
    return;
  }
  const state = useAppStore.getState();
  if (facts.state !== 'closed') {
    browserPaneRequests.opened.add(`${sessionId}:${tabId}`);
  }
  state.bindBrowserLiveTab({ sessionId, tabId, liveId: tabId });
  const visit = state.browserVisitedTab[hostSessionId] ?? null;
  if (visit !== null && visit.end === null && visit.ownerSessionId === sessionId) {
    state.visitBrowserTab({ hostSessionId, ownerSessionId: sessionId, tabId });
  }
  const openerRowId = openerId === null ? null : rowOfLiveTab({ sessionId, liveId: openerId });
  const ids = (state.browserSessionTabs[sessionId] ?? [])
    .map((tab) => tab.id)
    .filter((id) => id !== tabId);
  const openerIndex = ids.findIndex((id) => id === openerRowId);
  if (openerIndex < 0 || openerIndex === ids.length - 1) {
    return;
  }
  await state.reorderBrowserTabs({
    sessionId,
    ids: [...ids.slice(0, openerIndex + 1), tabId, ...ids.slice(openerIndex + 1)],
  });
};
