import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { openWebLink } from '../browser/openWebLink';
import { isPortOpenInBrowser } from './isPortOpenInBrowser';

type Params = {
  readonly terminalId: string;
  readonly sessionId: SessionId;
  readonly url: string;
  readonly port: number;
};

const PLAIN_CLICK = { metaKey: false, ctrlKey: false };

export const showRunPage = async ({ terminalId, sessionId, url, port }: Params): Promise<void> => {
  const state = useAppStore.getState();
  if (state.browserSessionTabs[sessionId] === undefined) {
    await state.loadBrowserSessionTabs({ sessionId });
  }
  const latest = useAppStore.getState();
  if (latest.terminalRuns[terminalId]?.url !== url) {
    return;
  }
  const tabs = latest.browserSessionTabs[sessionId] ?? [];
  if (isPortOpenInBrowser({ tabs, port })) {
    return;
  }
  await openWebLink({ sessionId, url, event: PLAIN_CLICK });
};
