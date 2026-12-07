import { useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { scopeWorkspaceOf } from '../../../../store/slices/browser/scopeWorkspaceOf';
import { isSignInEntry } from '../../isSignInEntry';
import { signInNoticePref } from '../../signInNoticePref';
import type { BrowserConsoleEntry } from '../../types';

type Params = {
  readonly sessionId: SessionId;
  readonly siteHost: string | null;
  readonly entries: ReadonlyArray<BrowserConsoleEntry>;
};

export type SignInNotice = {
  readonly isShown: boolean;
  readonly workspaceName: string | null;
  readonly dismiss: () => void;
};

export const useSignInNotice = ({ sessionId, siteHost, entries }: Params): SignInNotice => {
  const workspaceId = useAppStore(
    (state) =>
      scopeWorkspaceOf({ sessionId }) ??
      sessionById(state.sessions, sessionId)?.workspaceId ??
      null,
  );
  const workspaceName = useAppStore((state) =>
    workspaceId === null
      ? null
      : (state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? null),
  );
  const [seen, setSeen] = useState<ReadonlyArray<string>>(() => signInNoticePref.read());
  const key = workspaceId === null || siteHost === null ? null : `${workspaceId}|${siteHost}`;
  const hasSignInError = useMemo(
    () => entries.some((entry) => isSignInEntry({ entry })),
    [entries],
  );

  return {
    isShown: key !== null && hasSignInError && !seen.includes(key),
    workspaceName,
    dismiss: () => {
      if (key === null || seen.includes(key)) {
        return;
      }
      const sites = [...seen, key];
      setSeen(sites);
      signInNoticePref.write({ sites });
    },
  };
};
