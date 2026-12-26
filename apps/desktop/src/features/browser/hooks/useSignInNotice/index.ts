import { useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { scopeWorkspaceOf } from '../../../../store/slices/browser/scopeWorkspaceOf';
import { isLoopbackHost } from '../../isLoopbackHost';
import { isSignInAddress } from '../../isSignInAddress';
import { isSignInRefused } from '../../isSignInRefused';
import { signInNoticePref } from '../../signInNoticePref';
import { siteHostOf } from '../../siteHostOf';
import { siteKeyOf } from '../../siteKeyOf';
import type { BrowserConsoleEntry } from '../../types';

type Params = {
  readonly sessionId: SessionId;
  readonly pageUrl: string;
  readonly entries: ReadonlyArray<BrowserConsoleEntry>;
};

export type SignInNotice = {
  readonly isShown: boolean;
  readonly dismiss: () => void;
};

type PageParams = Pick<Params, 'pageUrl'>;

const isPublicSignIn = ({ pageUrl }: PageParams): boolean => {
  const host = siteHostOf({ url: pageUrl });
  return host !== null && !isLoopbackHost({ host }) && isSignInAddress({ url: pageUrl });
};

export const useSignInNotice = ({ sessionId, pageUrl, entries }: Params): SignInNotice => {
  const workspaceId = useAppStore(
    (state) =>
      scopeWorkspaceOf({ sessionId }) ??
      sessionById(state.sessions, sessionId)?.workspaceId ??
      null,
  );
  const [seen, setSeen] = useState<ReadonlyArray<string>>(() => signInNoticePref.read());
  const host = siteHostOf({ url: pageUrl });
  const key =
    workspaceId === null || host === null ? null : `${workspaceId}|${siteKeyOf({ host })}`;
  const isSignIn = useMemo(
    () =>
      isPublicSignIn({ pageUrl }) || entries.some((entry) => isSignInRefused({ entry, pageUrl })),
    [entries, pageUrl],
  );

  return {
    isShown: key !== null && isSignIn && !seen.includes(key),
    dismiss: () => {
      if (key === null) {
        return;
      }
      const sites = [...signInNoticePref.read().filter((site) => site !== key), key];
      setSeen(sites);
      signInNoticePref.write({ sites });
    },
  };
};
