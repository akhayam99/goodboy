import { browserLendFailureText } from '../../browser/browserLendFailureText';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserLendOf } from './browserLendOf';
import { browserSeenOf, seenTabIdOf } from './browserSeenOf';
import { browserShownOf, browserTabLabelOf } from './browserShownOf';
import { SEEN_CHANGED } from './seenChanged';
import { sessionLabelOf } from './sessionLabelOf';

const NO_TAB = 'No browser tab is open.';
const NOT_LENT = "That tab isn't lent to the Lead.";

export const BROWSER_TAKE_BACK: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browser.takeBack',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['riprendi la scheda dal Lead', 'riprenditi la scheda del browser'],
      en: ['take the tab back from the lead', 'take back the browser tab'],
      es: ['recupera la pestaña del Lead'],
      fr: ["reprends l'onglet au Lead"],
      de: ['nimm den tab vom Lead zurück'],
    },
    pre: ({ args, state }) => {
      const found = browserShownOf({ state, sessionId: args.session });
      if (found.shown === null) {
        return { reason: NO_TAB };
      }
      const target = browserLendOf({
        state,
        ownerSessionId: found.ownerSessionId,
        tab: found.shown.tab,
      });
      return target.lend === null ? { reason: NOT_LENT } : null;
    },
    seen: ({ args, state }) => browserSeenOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const { shown, ownerSessionId } = browserShownOf({ state, sessionId: args.session });
      return shown === null
        ? 'Take the browser tab back from the Lead'
        : `Take ${browserTabLabelOf({ tab: shown.tab })} back from the Lead of ${sessionLabelOf({ state, sessionId: ownerSessionId })}`;
    },
    run: async ({ args, env, seen }) => {
      const tabId = seenTabIdOf({ seen });
      if (tabId === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const state = env.getState();
      const found = browserShownOf({ state, sessionId: args.session });
      const tab = [
        ...found.tabs,
        ...found.pins,
        ...(found.shown === null ? [] : [found.shown.tab]),
      ].find((candidate) => candidate.id === tabId);
      if (tab === undefined) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const target = browserLendOf({ state, ownerSessionId: found.ownerSessionId, tab });
      if (target.liveId === null || target.lend === null) {
        return { isOk: false, reason: NOT_LENT };
      }
      const outcome = await state.takeBackBrowserTab({
        tabId: target.liveId,
        sessionId: found.ownerSessionId,
        isByHand: true,
      });
      if (outcome.kind === 'done') {
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      }
      return {
        isOk: false,
        reason:
          outcome.kind === 'refused'
            ? browserLendFailureText({ error: outcome.error })
            : SEEN_CHANGED,
      };
    },
  },
});
