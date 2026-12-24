import { browserActFailureText } from '../../browser/browserActFailureText';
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
const ALREADY = 'The Lead can already click and type in that tab.';
const UNSUPPORTED = "This tab can't be used to click and type.";

export const BROWSER_LET_ACT: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browser.letAct',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Allow',
    phrases: {
      it: [
        'fai cliccare e scrivere il Lead in questa scheda',
        'lascia agire il Lead in questa scheda',
      ],
      en: ['let the lead click and type in this tab', 'let the lead act in this tab'],
      es: ['deja que el Lead haga clic y escriba en esta pestaña'],
      fr: ['laisse le Lead cliquer et écrire dans cet onglet'],
      de: ['lass den Lead in diesem tab klicken und tippen'],
    },
    pre: ({ args, state }) => {
      const found = browserShownOf({ state, sessionId: args.session });
      if (found.shown === null) {
        return { reason: NO_TAB };
      }
      const { lend } = browserLendOf({
        state,
        ownerSessionId: found.ownerSessionId,
        tab: found.shown.tab,
      });
      if (lend?.state !== 'lent') {
        return { reason: NOT_LENT };
      }
      if (lend.canAct) {
        return { reason: ALREADY };
      }
      return lend.isActSupported ? null : { reason: UNSUPPORTED };
    },
    seen: ({ args, state }) => browserSeenOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const { shown, ownerSessionId } = browserShownOf({ state, sessionId: args.session });
      return shown === null
        ? 'Let the Lead click and type in the browser tab'
        : `Let the Lead of ${sessionLabelOf({ state, sessionId: ownerSessionId })} click and type in ${browserTabLabelOf({ tab: shown.tab })}`;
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
      if (target.liveId === null || target.lend?.state !== 'lent') {
        return { isOk: false, reason: NOT_LENT };
      }
      const outcome = await state.letBrowserTabAct({
        tabId: target.liveId,
        sessionId: found.ownerSessionId,
      });
      if (outcome.kind === 'done') {
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      }
      return {
        isOk: false,
        reason:
          outcome.kind === 'refused'
            ? browserActFailureText({ error: outcome.error })
            : SEEN_CHANGED,
      };
    },
  },
});
