import { showBrowser } from '../../browser/showBrowser';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { sessionLabelOf } from './sessionLabelOf';

export const BROWSER_ALL_TABS: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browser.allTabs',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['mostra tutte le schede del browser', 'elenco di tutte le schede'],
      en: ['show all browser tabs', 'list every browser tab'],
      es: ['muestra todas las pestañas del navegador'],
      fr: ['montre tous les onglets du navigateur'],
      de: ['zeige alle browser tabs'],
    },
    pre: () => null,
    describe: ({ args, state }) =>
      `List the browser tabs of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      showBrowser({ sessionId: args.session });
      env.getState().askBrowserTabList({ sessionId: args.session, words: '' });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
