import { homeDeck } from '../../home/voice/homeDeck';
import { isReplyVoiceOn } from '../../voice/reply/isReplyVoiceOn';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

const NOT_HOME = 'Open Home to hear what waits for you.';

const NO_VOICE = 'Turn on spoken replies in Settings to hear it.';

export const HOME_READ: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'home.read',
    area: 'navigation',
    page: { place: 'home' },
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['leggimi la richiesta', 'leggimi questa richiesta'],
      en: ['read me the request', 'read this request to me'],
      es: ['léeme la solicitud'],
      fr: ['lis-moi la demande'],
      de: ['lies mir die Anfrage vor'],
    },
    pre: ({ state }) => {
      if (homeDeck.card({ state }) === null) {
        return { reason: NOT_HOME };
      }
      return isReplyVoiceOn({ state }) ? null : { reason: NO_VOICE };
    },
    describe: () => 'Read the open request',
    run: async ({ env }) =>
      homeDeck.card({ state: env.getState() }) === null
        ? { isOk: false, reason: NOT_HOME }
        : { isOk: true, touched: [{ kind: 'place', id: 'home' }] },
  },
});
