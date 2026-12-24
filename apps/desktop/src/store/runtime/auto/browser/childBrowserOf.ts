import {
  browserAskOf,
  browserStartOf,
  type AutoDelegationRole,
  type AutoRefusalCode,
  type BrowserAsk,
  type DelegateChildSpec,
} from '@goodboy/core/auto';
import { listOpenAutoDelegations, type AutoDelegation, type AutoTree } from '@goodboy/db';
import { latestUserTextOf } from '../resolveChild/latestUserTextOf';
import type { AgentVerbContext } from '../verbContext';
import { browserLabelOf } from './browserLabelOf';

type Params = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  child: DelegateChildSpec;
  role: AutoDelegationRole;
  retry: AutoDelegation | null;
  busyWith: string | null;
}>;

export type ChildBrowser =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'ready'; ask: BrowserAsk }>
  | Readonly<{ kind: 'refused'; code: AutoRefusalCode; message: string }>;

export const childBrowserOf = async ({
  ctx,
  tree,
  child,
  role,
  retry,
  busyWith,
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
  const open = await listOpenAutoDelegations({ db: ctx.db, treeId: tree.id });
  const working = open.find((row) => browserAskOf({ request: row.request }) !== null);
  const busy =
    working === undefined ? busyWith : browserLabelOf({ id: working.id, request: working.request });
  if (busy !== null) {
    return {
      kind: 'refused',
      code: 'browser_busy',
      message: `"${busy}" already works in the browser, one agent at a time. Wait for its result, then start this one`,
    };
  }
  const earlier = retry === null ? null : browserAskOf({ request: retry.request });
  const start =
    earlier !== null && earlier.url === child.browser
      ? { url: earlier.url, site: earlier.site }
      : browserStartOf({
          address: child.browser,
          userText: await latestUserTextOf({ ctx, tree }),
        });
  const tabId =
    earlier === null
      ? null
      : ctx.ports.readLentTab({ sessionId: tree.sessionId, site: start.site });
  return { kind: 'ready', ask: { ...start, tabId, isRestarted: false } };
};
