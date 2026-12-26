import { browserFailureText } from '../../browser/browserFailureText';
import { browserHost } from '../../browser/browserHost';
import { pageLinkOf } from '../../browser/pageLinkOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { browserLiveTabOf } from './browserLiveTabOf';

type LinkArgs = {
  readonly position?: number;
  readonly words?: string;
};

type ArgsParams = {
  readonly args: LinkArgs;
};

const NO_TAB = 'No browser tab is open.';
const NOT_LOADED = "That page isn't loaded. Open the browser first.";
const NO_LINK = 'Say which link: the second one, or the words of its title.';
const NOT_FOUND = "That link isn't on the page.";

const linkWordsOf = ({ args }: ArgsParams): string => (args.words ?? '').trim();

const isNamed = ({ args }: ArgsParams): boolean =>
  args.position === undefined
    ? linkWordsOf({ args }) !== ''
    : Number.isInteger(args.position) && args.position > 0;

export const BROWSER_OPEN_LINK: AnyVoiceCommand = commandFromStoreWrite<LinkArgs>({
  command: {
    id: 'browser.openLink',
    area: 'look',
    page: 'anywhere',
    args: {
      position: { kind: 'number', isOptional: true },
      words: { kind: 'text', isOptional: true },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['apri il secondo video nel browser', 'clicca il primo risultato della pagina'],
      en: ['play the second video in the browser', 'click the first result on the page'],
    },
    pre: ({ args, state }) => {
      if (!isNamed({ args })) {
        return { reason: NO_LINK };
      }
      return browserLiveTabOf({ state }) === null ? { reason: NO_TAB } : null;
    },
    describe: ({ args }) =>
      args.position === undefined
        ? `Open "${linkWordsOf({ args })}" on the page`
        : `Open result ${args.position} on the page`,
    run: async ({ args, env }) => {
      const target = browserLiveTabOf({ state: env.getState() });
      if (target === null) {
        return { isOk: false, reason: NO_TAB };
      }
      const { liveId, ownerSessionId } = target;
      if (liveId === null) {
        return { isOk: false, reason: NOT_LOADED };
      }
      try {
        const links = await browserHost.pageLinks({ tabId: liveId, sessionId: ownerSessionId });
        const link = pageLinkOf({ links, position: args.position, words: args.words });
        if (link === null) {
          return { isOk: false, reason: NOT_FOUND };
        }
        await browserHost.navigate({ tabId: liveId, url: link.url });
      } catch (failure) {
        return { isOk: false, reason: browserFailureText({ error: failure }) };
      }
      return { isOk: true, touched: [] };
    },
  },
});
