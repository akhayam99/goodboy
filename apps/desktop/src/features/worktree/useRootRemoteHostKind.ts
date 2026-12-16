import { useEffect, useState } from 'react';
import type { RemoteHostKind } from '../../shared/utils/remoteHost';
import { REMOTE_HOST_KINDS } from './remoteHostKinds';
import { resolveRemoteHostKind } from './resolveRemoteHostKind';

type Params = {
  readonly rootPath: string | null;
  readonly gitlabHosts: ReadonlyArray<string>;
  readonly isEnabled: boolean;
};

export const useRootRemoteHostKind = ({
  rootPath,
  gitlabHosts,
  isEnabled,
}: Params): RemoteHostKind | null => {
  const [kind, setKind] = useState<RemoteHostKind | null>(() =>
    rootPath != null && isEnabled ? (REMOTE_HOST_KINDS.get(rootPath) ?? null) : null,
  );
  const hostsKey = gitlabHosts.join('|');

  useEffect(() => {
    if (rootPath == null || !isEnabled) {
      setKind(null);
      return;
    }
    let isDisposed = false;
    void resolveRemoteHostKind({ rootPath, gitlabHosts })
      .then((next) => {
        if (!isDisposed) {
          setKind(next);
        }
      })
      .catch(() => {
        if (!isDisposed) {
          setKind('other');
        }
      });
    return () => {
      isDisposed = true;
    };
  }, [gitlabHosts, hostsKey, isEnabled, rootPath]);

  return kind;
};
