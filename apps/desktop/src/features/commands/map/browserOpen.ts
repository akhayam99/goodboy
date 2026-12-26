import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isLoopbackHost } from '../../browser/isLoopbackHost';
import { openSiteInView } from '../../browser/openSiteInView';
import { siteHostOf } from '../../browser/siteHostOf';
import { areWordsSaid } from '../areWordsSaid';
import { bareHostOf } from '../site/bareHostOf';
import { isAddressSaid } from '../site/isAddressSaid';
import { siteSearchUrlOf } from '../site/siteSearchUrlOf';
import { sitesNamedIn } from '../site/sitesNamedIn';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { browserLiveTabOf } from './browserLiveTabOf';
import { browserScopeOf } from './browserScopeOf';
import { webAddressOf } from './webAddressOf';

type OpenArgs = {
  readonly url: string;
  readonly session?: SessionId;
  readonly search?: string;
};

type NameParams = {
  readonly url: string;
};

type TargetParams = {
  readonly args: OpenArgs;
};

type OnScreenParams = TargetParams & {
  readonly state: AppStore;
};

const NO_WORKSPACE = 'Open a workspace first.';
const NOT_OPENED = "Couldn't open that address.";

const askAddressOf = ({ url }: NameParams): string =>
  url.trim() === ''
    ? 'Say the name or the address of the site.'
    : `I don't know the address of "${url.trim()}". Say it, such as harborline.dev.`;

const isSearch = ({ args }: TargetParams): boolean => (args.search ?? '').trim() !== '';

const targetUrlOf = ({ args }: TargetParams): string | null =>
  isSearch({ args })
    ? siteSearchUrlOf({ spoken: args.url, search: args.search ?? '' })
    : webAddressOf({ spoken: args.url });

const missOf = ({ args }: TargetParams): string =>
  isSearch({ args })
    ? `I can't search inside "${args.url.trim()}". I can open it for you.`
    : askAddressOf(args);

const isSiteOnScreen = ({ args, state }: OnScreenParams): boolean => {
  const url = targetUrlOf({ args });
  const wanted = url === null ? null : siteHostOf({ url });
  const shown = browserLiveTabOf({ state, session: args.session });
  const here = shown === null ? null : siteHostOf({ url: shown.tab.url });
  return (
    wanted !== null && here !== null && bareHostOf({ host: wanted }) === bareHostOf({ host: here })
  );
};

export const BROWSER_OPEN: AnyVoiceCommand = commandFromStoreWrite<OpenArgs>({
  command: {
    id: 'browser.open',
    area: 'look',
    page: 'anywhere',
    args: {
      url: { kind: 'text' },
      session: { kind: 'session', isOptional: true, isScreenDefault: true },
      search: { kind: 'text', isOptional: true },
    },
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: [
        'apri localhost:3000/settings',
        "apri l'indirizzo della documentazione",
        'apri github nel browser',
        'vai sul sito di linear',
        'collegati a linear',
        'cerca i retry dei webhook su google',
      ],
      en: [
        'open localhost:3000/settings',
        'open the docs address in the browser',
        'open github in the browser',
        'go to the linear website',
        'sign me in to linear',
        'search google for webhook retries',
      ],
    },
    pre: ({ args, state }) => {
      if (targetUrlOf({ args }) === null) {
        return { reason: missOf({ args }) };
      }
      return browserScopeOf({ state, session: args.session }) === null
        ? { reason: NO_WORKSPACE }
        : null;
    },
    describe: ({ args }) =>
      isSearch({ args })
        ? `Search ${args.url.trim()} for ${(args.search ?? '').trim()}`
        : `Open ${webAddressOf({ spoken: args.url }) ?? args.url}`,
    isLeaving: ({ args }) => {
      const url = targetUrlOf({ args });
      return url !== null && !isLoopbackHost({ host: new URL(url).hostname });
    },
    isSaid: ({ args, state, said }) => {
      if (isSearch({ args })) {
        return (
          (sitesNamedIn({ text: said }).length > 0 || isSiteOnScreen({ args, state })) &&
          areWordsSaid({ text: args.search ?? '', said })
        );
      }
      const url = webAddressOf({ spoken: args.url });
      return url !== null && isAddressSaid({ url, said });
    },
    run: async ({ args, env }) => {
      const url = targetUrlOf({ args });
      if (url === null) {
        return { isOk: false, reason: missOf({ args }) };
      }
      const scope = browserScopeOf({ state: env.getState(), session: args.session });
      if (scope === null) {
        return { isOk: false, reason: NO_WORKSPACE };
      }
      try {
        const isInView = await openSiteInView({ sessionId: scope, url });
        return isInView ? { isOk: true, touched: [] } : { isOk: false, reason: NOT_OPENED };
      } catch {
        return { isOk: false, reason: NOT_OPENED };
      }
    },
  },
});
