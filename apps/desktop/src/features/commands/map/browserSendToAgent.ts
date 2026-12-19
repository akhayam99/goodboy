import { sendPageToAgent } from '../../browser/sendPageToAgent';
import { lensPlace } from '../../../store/slices/navigation/canonicalLocation';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserSeenOf, seenTabIdOf } from './browserSeenOf';
import { browserShownOf, browserTabLabelOf } from './browserShownOf';
import { isPageSendAgentValid, pageSendAgentOf } from './pageSendAgentOf';
import { SEEN_CHANGED } from './seenChanged';
import { sessionLabelOf } from './sessionLabelOf';

type UrlParams = {
  readonly url: string;
};

const NO_TAB = 'No browser tab is open.';
const NO_AGENT = 'This session has no agent to add the page to.';
const VISITING = 'Open the session of this tab to add its page.';
const NOT_WEB = 'Only a web page can be added to a message.';

const isWebUrl = ({ url }: UrlParams): boolean =>
  url.startsWith('http://') || url.startsWith('https://');

export const BROWSER_SEND_TO_AGENT: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browserTab.sendToAgent',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Add',
    phrases: {
      it: ['aggiungi la pagina al messaggio', "manda questa pagina all'agente"],
      en: ['add the page to the message', 'send this page to the agent'],
      es: ['añade la página al mensaje'],
      fr: ['ajoute la page au message'],
      de: ['füge die seite zur nachricht hinzu'],
    },
    pre: ({ args, state }) => {
      const { shown, isVisiting } = browserShownOf({ state, sessionId: args.session });
      if (shown === null) {
        return { reason: NO_TAB };
      }
      if (isVisiting) {
        return { reason: VISITING };
      }
      if (!isWebUrl({ url: shown.tab.url })) {
        return { reason: NOT_WEB };
      }
      return pageSendAgentOf({ state, sessionId: args.session }) === null
        ? { reason: NO_AGENT }
        : null;
    },
    seen: ({ args, state }) => browserSeenOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const { shown } = browserShownOf({ state, sessionId: args.session });
      return shown === null
        ? 'Add the page to the message'
        : `Add ${browserTabLabelOf({ tab: shown.tab })} to the message of ${sessionLabelOf({ state, sessionId: args.session })}`;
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
      const tab = [...found.tabs, ...found.pins].find((candidate) => candidate.id === tabId);
      const liveId = state.browserLiveTabs[args.session]?.[tabId];
      const agentId = pageSendAgentOf({ state, sessionId: args.session });
      if (tab === undefined || liveId === undefined) {
        return { isOk: false, reason: "That tab isn't open anymore." };
      }
      if (agentId === null) {
        return { isOk: false, reason: NO_AGENT };
      }
      const status = await sendPageToAgent({
        sessionId: args.session,
        tabId: liveId,
        rowId: tab.id,
        url: tab.url,
        agentId,
        queue: ({ agentId: targetId, handoff }) => {
          const latest = env.getState();
          if (
            !isPageSendAgentValid({ state: latest, sessionId: args.session, agentId: targetId })
          ) {
            return false;
          }
          latest.queueOutputHandoff({ agentId: targetId, handoff });
          if (latest.currentSessionId !== args.session) {
            latest.navigate({
              to: lensPlace({ state: latest, sessionId: args.session, lens: null }),
            });
          }
          return true;
        },
      });
      return status === 'sent'
        ? { isOk: true, touched: [{ kind: 'session', id: args.session }] }
        : { isOk: false, reason: "Couldn't add the page to the message." };
    },
  },
});
