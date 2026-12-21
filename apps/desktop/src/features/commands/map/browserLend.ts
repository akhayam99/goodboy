import { browserLendFailureText } from '../../browser/browserLendFailureText';
import { hasSessionLead } from '../../browser/hasSessionLead';
import { isWebUrl } from '../../browser/isWebUrl';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserLendOf } from './browserLendOf';
import { browserSeenOf, seenTabIdOf } from './browserSeenOf';
import { browserShownOf, browserTabLabelOf } from './browserShownOf';
import { SEEN_CHANGED } from './seenChanged';
import { sessionLabelOf } from './sessionLabelOf';

const NO_TAB = 'No browser tab is open.';
const VISITING = 'Open the session of this tab to lend it.';
const NOT_WEB = 'Only a web page can be lent.';
const NOT_OPEN = "That tab isn't open.";
const NO_LEAD = 'Start a Lead in this session to lend a tab.';
const ALREADY = 'That tab is already lent to the Lead.';

export const BROWSER_LEND: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browser.lend',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Lend',
    phrases: {
      it: ['presta questa scheda al Lead', 'presta la scheda del browser al Lead'],
      en: ['lend this tab to the lead', 'lend the browser tab to the lead'],
      es: ['presta esta pestaña al Lead'],
      fr: ['prête cet onglet au Lead'],
      de: ['leihe diesen tab dem Lead'],
    },
    pre: ({ args, state }) => {
      const found = browserShownOf({ state, sessionId: args.session });
      if (found.shown === null) {
        return { reason: NO_TAB };
      }
      if (found.isVisiting) {
        return { reason: VISITING };
      }
      if (!hasSessionLead({ agents: state.sessionPhaseRuns[args.session] })) {
        return { reason: NO_LEAD };
      }
      if (!isWebUrl({ url: found.shown.tab.url })) {
        return { reason: NOT_WEB };
      }
      const target = browserLendOf({
        state,
        ownerSessionId: found.ownerSessionId,
        tab: found.shown.tab,
      });
      if (target.liveId === null) {
        return { reason: NOT_OPEN };
      }
      return target.lend?.state === 'lent' ? { reason: ALREADY } : null;
    },
    seen: ({ args, state }) => browserSeenOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const { shown } = browserShownOf({ state, sessionId: args.session });
      return shown === null
        ? 'Lend the browser tab to the Lead'
        : `Lend ${browserTabLabelOf({ tab: shown.tab })} to the Lead of ${sessionLabelOf({ state, sessionId: args.session })}`;
    },
    run: async ({ args, env, seen }) => {
      const tabId = seenTabIdOf({ seen });
      if (tabId === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const state = env.getState();
      const found = browserShownOf({ state, sessionId: args.session });
      if (found.isVisiting) {
        return { isOk: false, reason: VISITING };
      }
      if (!hasSessionLead({ agents: state.sessionPhaseRuns[args.session] })) {
        return { isOk: false, reason: NO_LEAD };
      }
      const tab = [...found.tabs, ...found.pins].find((candidate) => candidate.id === tabId);
      if (tab === undefined || !isWebUrl({ url: tab.url })) {
        return { isOk: false, reason: tab === undefined ? SEEN_CHANGED : NOT_WEB };
      }
      const target = browserLendOf({ state, ownerSessionId: args.session, tab });
      if (target.liveId === null) {
        return { isOk: false, reason: NOT_OPEN };
      }
      const outcome = await state.lendBrowserTab({
        tabId: target.liveId,
        sessionId: args.session,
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
