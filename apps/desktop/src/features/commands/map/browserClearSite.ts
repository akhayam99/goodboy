import type { SessionId } from '@goodboy/types';
import { isOffered } from '../../../shared/platform/isOffered';
import type { AppStore } from '../../../store/store';
import { browserFailureText } from '../../browser/browserFailureText';
import { browserHost } from '../../browser/browserHost';
import { siteHostOf } from '../../browser/siteHostOf';
import { bareHostOf } from '../site/bareHostOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { browserLiveTabOf } from './browserLiveTabOf';
import { browserScopeOf } from './browserScopeOf';
import { SEEN_CHANGED } from './seenChanged';
import { webAddressOf } from './webAddressOf';
import { withSeenGuard } from './withSeenGuard';

type SiteArgs = {
  readonly site?: string;
};

type FindParams = {
  readonly args: SiteArgs;
  readonly state: AppStore;
};

type SiteTab = {
  readonly host: string;
  readonly liveId: string;
};

type OpenParams = {
  readonly state: AppStore;
  readonly scope: SessionId;
  readonly wanted: string;
};

const MAC_ONLY = 'Clearing one site works only on a Mac. Use the browser menu.';

const missOf = ({ args }: Pick<FindParams, 'args'>): string =>
  (args.site ?? '').trim() === ''
    ? 'Open the site in the browser first.'
    : `Open ${(args.site ?? '').trim()} in the browser first.`;

const openTabOn = ({ state, scope, wanted }: OpenParams): SiteTab | null => {
  const live = state.browserLiveTabs[scope] ?? {};
  const [found] = (state.browserSessionTabs[scope] ?? []).flatMap((tab) => {
    const host = siteHostOf({ url: tab.url });
    const liveId = live[tab.id];
    return host !== null && liveId !== undefined && bareHostOf({ host }) === wanted
      ? [{ host, liveId }]
      : [];
  });
  return found ?? null;
};

const siteTabFor = ({ args, state }: FindParams): SiteTab | null => {
  const spoken = (args.site ?? '').trim();
  const shown = browserLiveTabOf({ state });
  const shownHost = shown === null ? null : siteHostOf({ url: shown.tab.url });
  const shownSite =
    shown === null || shown.liveId === null || shownHost === null
      ? null
      : { host: shownHost, liveId: shown.liveId };
  if (spoken === '') {
    return shownSite;
  }
  const address = webAddressOf({ spoken });
  const named = address === null ? null : siteHostOf({ url: address });
  if (named === null) {
    return null;
  }
  const wanted = bareHostOf({ host: named });
  if (shownSite !== null && bareHostOf({ host: shownSite.host }) === wanted) {
    return shownSite;
  }
  const scope = browserScopeOf({ state });
  return scope === null ? null : openTabOn({ state, scope, wanted });
};

const CLEAR_SITE = commandFromStoreWrite<SiteArgs>({
  command: {
    id: 'browser.clearSite',
    area: 'look',
    page: 'anywhere',
    args: { site: { kind: 'text', isOptional: true } },
    effect: 'delete',
    risk: 'confirm',
    undo: 'none',
    verb: 'Clear',
    phrases: {
      it: ['pulisci i dati di github nel browser', 'fammi uscire da github nel browser'],
      en: ['clear the site data of github', 'sign me out of github in the browser'],
    },
    pre: ({ args, state }) => {
      if (!isOffered({ thing: 'browserPageTools' })) {
        return { reason: MAC_ONLY };
      }
      return siteTabFor({ args, state }) === null ? { reason: missOf({ args }) } : null;
    },
    describe: ({ args, state }) => {
      const found = siteTabFor({ args, state });
      const site = found === null ? (args.site ?? 'the site').trim() : found.host;
      return `Clear the browser data of ${site} and sign out there`;
    },
    run: async ({ args, env }) => {
      const found = siteTabFor({ args, state: env.getState() });
      if (found === null) {
        return { isOk: false, reason: missOf({ args }) };
      }
      try {
        await browserHost.clearData({
          tabId: found.liveId,
          scope: 'site',
          host: found.host,
          extraHosts: [],
        });
      } catch (failure) {
        return { isOk: false, reason: browserFailureText({ error: failure }) };
      }
      return { isOk: true, touched: [] };
    },
  },
});

export const BROWSER_CLEAR_SITE: AnyVoiceCommand = withSeenGuard({
  command: CLEAR_SITE,
  seenOf: ({ args, state }) => {
    const { site } = args;
    const found = siteTabFor({ args: typeof site === 'string' ? { site } : {}, state });
    return found === null ? null : `${found.liveId} ${found.host}`;
  },
  changed: SEEN_CHANGED,
});
