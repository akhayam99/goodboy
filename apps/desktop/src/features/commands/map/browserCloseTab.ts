import { browserHost } from '../../browser/browserHost';
import { isTabGone } from '../../browser/isTabGone';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserSeenOf, seenTabIdOf } from './browserSeenOf';
import { browserShownOf, browserTabLabelOf } from './browserShownOf';
import { SEEN_CHANGED } from './seenChanged';
import { sessionLabelOf } from './sessionLabelOf';

const NO_TAB = 'No browser tab is open.';
const PINNED = 'A pinned tab stays open. Unpin it first.';

export const BROWSER_CLOSE_TAB: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browser.closeTab',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['chiudi la scheda del browser', 'chiudi questa scheda'],
      en: ['close the browser tab', 'close this tab'],
      es: ['cierra la pestaña del navegador'],
      fr: ["ferme l'onglet du navigateur"],
      de: ['schließe den browser tab'],
    },
    pre: ({ args, state }) => {
      const { shown } = browserShownOf({ state, sessionId: args.session });
      if (shown === null) {
        return { reason: NO_TAB };
      }
      return shown.isPin ? { reason: PINNED } : null;
    },
    seen: ({ args, state }) => browserSeenOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const { shown, ownerSessionId } = browserShownOf({ state, sessionId: args.session });
      return shown === null
        ? 'Close the browser tab'
        : `Close ${browserTabLabelOf({ tab: shown.tab })} in ${sessionLabelOf({ state, sessionId: ownerSessionId })}`;
    },
    run: async ({ args, env, seen }) => {
      const tabId = seenTabIdOf({ seen });
      if (tabId === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const state = env.getState();
      const ownerId = browserShownOf({ state, sessionId: args.session }).ownerSessionId;
      const tab = (state.browserSessionTabs[ownerId] ?? []).find(
        (candidate) => candidate.id === tabId,
      );
      if (tab === undefined) {
        return { isOk: false, reason: 'That tab is already closed.' };
      }
      const liveId = state.browserLiveTabs[ownerId]?.[tab.id];
      if (liveId !== undefined) {
        try {
          await browserHost.close({ tabId: liveId });
        } catch (failure) {
          if (!isTabGone({ error: failure })) {
            return { isOk: false, reason: "Couldn't close the tab." };
          }
        }
      }
      const isDone = await env.getState().closeBrowserTab({ sessionId: ownerId, tabId });
      return isDone
        ? { isOk: true, touched: [{ kind: 'session', id: ownerId }] }
        : { isOk: false, reason: "Couldn't close the tab." };
    },
  },
});
