import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserSeenOf, seenTabIdOf } from './browserSeenOf';
import { browserShownOf, browserTabLabelOf } from './browserShownOf';
import { SEEN_CHANGED } from './seenChanged';

type PinArg = BrowserArg & {
  readonly mode: string;
};

const NO_TAB = 'No browser tab is open.';
const NO_PROJECT = 'This session has no project to pin the tab to.';
const VISITING = 'Open the session of this tab to pin it.';
const FAILED = "Couldn't change the pin.";

export const BROWSER_PIN: AnyVoiceCommand = commandFromStoreWrite<PinArg>({
  command: {
    id: 'browser.pin',
    area: 'look',
    page: 'anywhere',
    args: { ...BROWSER_ARGS, mode: { kind: 'choice', choices: ['pin', 'unpin'] } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['fissa la scheda del browser'],
      en: ['pin the browser tab'],
      es: ['fija la pestaña del navegador'],
      fr: ["épingle l'onglet du navigateur"],
      de: ['pinne den browser tab an'],
    },
    pre: ({ args, state }) => {
      const found = browserShownOf({ state, sessionId: args.session });
      if (found.shown === null) {
        return { reason: NO_TAB };
      }
      if (found.isVisiting) {
        return { reason: VISITING };
      }
      if (found.projectId === null) {
        return { reason: NO_PROJECT };
      }
      if (args.mode === 'pin' && found.shown.isPin) {
        return { reason: 'That tab is already pinned.' };
      }
      return args.mode === 'unpin' && !found.shown.isPin
        ? { reason: "That tab isn't pinned." }
        : null;
    },
    seen: ({ args, state }) => browserSeenOf({ state, sessionId: args.session }),
    describe: ({ args, state }) => {
      const { shown } = browserShownOf({ state, sessionId: args.session });
      return shown === null
        ? 'Pin the browser tab'
        : `${shown.isPin ? 'Unpin' : 'Pin'} ${browserTabLabelOf({ tab: shown.tab })}`;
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
      if (found.projectId === null) {
        return { isOk: false, reason: NO_PROJECT };
      }
      const isPinned = found.pins.some((candidate) => candidate.id === tabId);
      if ((args.mode === 'pin' && isPinned) || (args.mode === 'unpin' && !isPinned)) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const isSession = found.tabs.some((candidate) => candidate.id === tabId);
      if (!isPinned && !isSession) {
        return { isOk: false, reason: 'That tab is gone.' };
      }
      const target = { sessionId: args.session, projectId: found.projectId, tabId };
      const isDone = isPinned
        ? await state.unpinBrowserTab(target)
        : await state.pinBrowserTab(target);
      return isDone
        ? { isOk: true, touched: [{ kind: 'session', id: args.session }] }
        : { isOk: false, reason: FAILED };
    },
  },
});
