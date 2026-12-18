import type { SessionId } from '@goodboy/types';
import { showBrowser } from '../../browser/showBrowser';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';

type ShowTabArgs = {
  readonly words: string;
  readonly session: SessionId;
};

const NO_WORDS = 'Say which tab to show.';

export const BROWSER_SHOW_TAB: AnyVoiceCommand = commandFromStoreWrite<ShowTabArgs>({
  command: {
    id: 'browser.showTab',
    area: 'look',
    page: 'anywhere',
    args: {
      words: { kind: 'text' },
      session: { kind: 'session', isScreenDefault: true },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['mostra la scheda webhook docs', 'vai alla scheda dei prezzi'],
      en: ['show the webhook docs tab', 'show the pricing tab'],
      es: ['muestra la pestaña de precios'],
      fr: ["montre l'onglet des tarifs"],
      de: ['zeige den preise tab'],
    },
    pre: ({ args }) => (args.words.trim() === '' ? { reason: NO_WORDS } : null),
    describe: ({ args, state }) =>
      `Look for the ${args.words.trim()} tab in ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env }) => {
      const words = args.words.trim();
      if (words === '') {
        return { isOk: false, reason: NO_WORDS };
      }
      showBrowser({ sessionId: args.session });
      env.getState().askBrowserTabList({ sessionId: args.session, words });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
