import { addressTextOf } from '../../browser/addressTextOf';
import { isFileAddress } from '../../browser/isFileAddress';
import { openPage } from '../../browser/openPage';
import { showBrowser } from '../../browser/showBrowser';
import type { BrowserTarget } from '../../browser/types';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { sessionLabelOf } from './sessionLabelOf';

type UrlParams = {
  readonly url: string;
};

const FALLBACK_BOUNDS = { x: 0, y: 0, width: 1, height: 1 };
const NOTHING = 'No browser tab was closed in this session.';

const targetOfUrl = ({ url }: UrlParams): BrowserTarget =>
  isFileAddress({ url }) ? { kind: 'local', path: addressTextOf({ url }) } : { kind: 'web', url };

export const BROWSER_REOPEN_TAB: AnyVoiceCommand = commandFromStoreWrite<BrowserArg>({
  command: {
    id: 'browser.reopenTab',
    area: 'look',
    page: 'anywhere',
    args: BROWSER_ARGS,
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['riapri la scheda chiusa del browser', 'riapri la scheda che ho chiuso'],
      en: ['reopen the closed browser tab', 'reopen the tab I closed'],
      es: ['reabre la pestaña cerrada del navegador'],
      fr: ["rouvre l'onglet fermé du navigateur"],
      de: ['öffne den geschlossenen browser tab wieder'],
    },
    pre: ({ args, state }) =>
      (state.browserClosedTabs[args.session] ?? []).length === 0 ? { reason: NOTHING } : null,
    seen: ({ args, state }): ResolvedArgs => {
      const closed = state.browserClosedTabs[args.session]?.[0];
      return closed === undefined ? {} : { url: closed.url };
    },
    describe: ({ args, state }) => {
      const closed = state.browserClosedTabs[args.session]?.[0];
      return closed === undefined
        ? 'Reopen the closed browser tab'
        : `Reopen ${closed.title === '' ? closed.url : closed.title} in ${sessionLabelOf({ state, sessionId: args.session })}`;
    },
    run: async ({ args, env, seen }) => {
      const url = seen?.['url'];
      const closed = env.getState().browserClosedTabs[args.session]?.[0];
      if (closed === undefined) {
        return { isOk: false, reason: NOTHING };
      }
      if (typeof url !== 'string' || url !== closed.url) {
        return { isOk: false, reason: 'That changed since you saw it. Say it again.' };
      }
      showBrowser({ sessionId: args.session });
      const outcome = await openPage({
        sessionId: args.session,
        target: targetOfUrl({ url }),
        bounds: FALLBACK_BOUNDS,
      });
      if (outcome !== 'opened') {
        return { isOk: false, reason: "Couldn't reopen the tab." };
      }
      await env.getState().forgetClosedBrowserTab({ sessionId: args.session });
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
