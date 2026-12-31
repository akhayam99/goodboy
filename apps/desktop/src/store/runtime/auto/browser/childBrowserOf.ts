import {
  browserAskOf,
  browserStartOf,
  type AutoDelegationRole,
  type AutoRefusalCode,
  type BrowserAsk,
  type DelegateChildSpec,
} from '@goodboy/core/auto';
import { listOpenAutoDelegations, type AutoDelegation, type AutoTree } from '@goodboy/db';
import { readAdmissionPermissions } from '../admission/readAdmissionPermissions';
import { latestUserTextOf } from '../resolveChild/latestUserTextOf';
import type { AgentVerbContext } from '../verbContext';
import { browserLabelOf } from './browserLabelOf';
import { coverOf } from './coverOf';
import { keptTabOf } from './keptTabOf';
import { readOwnPages } from './readOwnPages';
import { readSessionWork } from './readSessionWork';
import { startsAloneOf, type StartsAlone } from './startsAloneOf';

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  child: DelegateChildSpec;
  role: AutoDelegationRole;
  retry: AutoDelegation | null;
  busyWith: string | null;
  isUserAsked: boolean;
  isAsked: boolean;
}>;

export type ChildBrowser =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'ready'; ask: BrowserAsk; startsAlone: StartsAlone | null }>
  | Readonly<{ kind: 'refused'; code: AutoRefusalCode; message: string }>;

export const childBrowserOf = async ({
  ctx,
  tree,
  child,
  role,
  retry,
  busyWith,
  isUserAsked,
  isAsked,
}: Params): Promise<ChildBrowser> => {
  if (child.browser === undefined) {
    return { kind: 'none' };
  }
  if (role !== 'scout') {
    return {
      kind: 'refused',
      code: 'role_mismatch',
      message: 'only a scout works in the browser. Start a new scout with "browser"',
    };
  }
  if (!ctx.ports.canWorkInBrowser()) {
    return {
      kind: 'refused',
      code: 'spec_invalid',
      message: 'working in the browser is not available on this computer. Say so to the user',
    };
  }
  const { sessionId } = tree;
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId: tree.id });
  const working = open.find(
    (row) => row.state !== 'awaiting_confirm' && browserAskOf({ request: row.request }) !== null,
  );
  const busy =
    working === undefined ? busyWith : browserLabelOf({ id: working.id, request: working.request });
  if (busy !== null) {
    return {
      kind: 'refused',
      code: 'browser_busy',
      message: `"${busy}" already works in the browser, one agent at a time. Wait for its result, then start this one`,
    };
  }
  const work = await readSessionWork({ db: ctx.db, sessionId });
  const own = await readOwnPages({ db: ctx.db, sessionId });
  const earlier = retry === null ? null : browserAskOf({ request: retry.request });
  const start =
    earlier !== null && earlier.url === child.browser
      ? { url: earlier.url, site: earlier.site }
      : browserStartOf({
          address: child.browser,
          userText: await latestUserTextOf({ ctx, tree }),
          ownPages: own.pages,
        });
  const { level } = await readAdmissionPermissions({ db: ctx.db, treeId: tree.id });
  const startsAlone = startsAloneOf({
    level,
    site: start.site,
    isAsked,
    answers: await ctx.ports.readSiteAnswers({ sessionId }),
    work,
    own,
  });
  const cover = coverOf({ quote: child.save ?? null, address: child.browser, work, own });
  const keptTabId =
    earlier === null || retry === null || (cover !== null && startsAlone !== null)
      ? null
      : keptTabOf({
          lent: ctx.ports.readLentTab({ sessionId, site: start.site }),
          earlier: retry,
          isUserAsked,
          nowMs: ctx.now(),
        });
  return {
    kind: 'ready',
    ask: {
      ...start,
      tabId: keptTabId,
      isRestarted: false,
      ...(cover !== null && keptTabId === null && { cover }),
    },
    startsAlone: keptTabId === null ? startsAlone : null,
  };
};
