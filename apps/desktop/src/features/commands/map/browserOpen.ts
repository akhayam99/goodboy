import type { SessionId } from '@goodboy/types';
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';
import type { AppStore } from '../../../store/store';
import { isLoopbackHost } from '../../browser/isLoopbackHost';
import { openSiteInView } from '../../browser/openSiteInView';
import { isAddressSaid } from '../site/isAddressSaid';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { webAddressOf } from './webAddressOf';

type OpenArgs = {
  readonly url: string;
  readonly session?: SessionId;
};

type NameParams = {
  readonly url: string;
};

type ScopeParams = {
  readonly args: OpenArgs;
  readonly state: AppStore;
};

const NO_WORKSPACE = 'Open a workspace first.';
const NOT_OPENED = "Couldn't open that address.";

const askAddressOf = ({ url }: NameParams): string =>
  url.trim() === ''
    ? 'Say the name or the address of the site.'
    : `I don't know the address of "${url.trim()}". Say it, such as harborline.dev.`;

const browserScopeOf = ({ args, state }: ScopeParams): SessionId | null => {
  const isBehindAPage = args.session === state.currentSessionId && state.appStudio !== null;
  if (args.session !== undefined && !isBehindAPage) {
    return args.session;
  }
  return state.currentWorkspaceId === null
    ? null
    : workspaceBrowserScope({ workspaceId: state.currentWorkspaceId });
};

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
      it: [
        'apri localhost:3000/settings',
        "apri l'indirizzo della documentazione",
        'apri github nel browser',
        'vai sul sito di linear',
        'collegati a linear',
      ],
      en: [
        'open localhost:3000/settings',
        'open the docs address in the browser',
        'open github in the browser',
        'go to the linear website',
        'sign me in to linear',
      ],
    },
    pre: ({ args, state }) => {
      if (webAddressOf({ spoken: args.url }) === null) {
        return { reason: askAddressOf(args) };
      }
      return browserScopeOf({ args, state }) === null ? { reason: NO_WORKSPACE } : null;
    },
    describe: ({ args }) => `Open ${webAddressOf({ spoken: args.url }) ?? args.url}`,
    isLeaving: ({ args }) => {
      const url = webAddressOf({ spoken: args.url });
      return url !== null && !isLoopbackHost({ host: new URL(url).hostname });
    },
    isSaid: ({ args, said }) => {
      const url = webAddressOf({ spoken: args.url });
      return url !== null && isAddressSaid({ url, said });
    },
    run: async ({ args, env }) => {
      const url = webAddressOf({ spoken: args.url });
      if (url === null) {
        return { isOk: false, reason: askAddressOf(args) };
      }
      const scope = browserScopeOf({ args, state: env.getState() });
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
