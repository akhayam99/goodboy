import type { SessionId } from '@goodboy/types';
import { isLoopbackHost } from '../../browser/isLoopbackHost';
import { openLinkOrThrow } from '../../open/openLinkOrThrow';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { webAddressOf } from './webAddressOf';

type OpenArgs = {
  readonly url: string;
  readonly session?: SessionId;
};

const NOT_AN_ADDRESS = "That isn't a web address.";

export const BROWSER_OPEN: AnyVoiceCommand = commandFromStoreWrite<OpenArgs>({
  command: {
    id: 'browser.open',
    area: 'look',
    page: 'anywhere',
    args: {
      url: { kind: 'text' },
      session: { kind: 'session', isOptional: true, isScreenDefault: true },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri localhost:3000/settings', "apri l'indirizzo della documentazione"],
      en: ['open localhost:3000/settings', 'open the docs address in the browser'],
    },
    pre: ({ args }) =>
      webAddressOf({ spoken: args.url }) === null ? { reason: NOT_AN_ADDRESS } : null,
    describe: ({ args }) => `Open ${webAddressOf({ spoken: args.url }) ?? args.url}`,
    isLeaving: ({ args }) => {
      const url = webAddressOf({ spoken: args.url });
      return url !== null && !isLoopbackHost({ host: new URL(url).hostname });
    },
    run: async ({ args }) => {
      const url = webAddressOf({ spoken: args.url });
      if (url === null) {
        return { isOk: false, reason: NOT_AN_ADDRESS };
      }
      try {
        await openLinkOrThrow({ url, sessionId: args.session ?? null });
      } catch {
        return { isOk: false, reason: "Couldn't open that address." };
      }
      return { isOk: true, touched: [] };
    },
  },
});
