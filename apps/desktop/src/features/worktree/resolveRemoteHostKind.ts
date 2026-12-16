import { classifyRemoteHost, type RemoteHostKind } from '../../shared/utils/remoteHost';
import { REMOTE_HOST_KINDS } from './remoteHostKinds';
import { worktreeRemoteUrl } from './worktree';

type Params = {
  readonly rootPath: string;
  readonly gitlabHosts: ReadonlyArray<string>;
};

export const resolveRemoteHostKind = async ({
  rootPath,
  gitlabHosts,
}: Params): Promise<RemoteHostKind> => {
  const cached = REMOTE_HOST_KINDS.get(rootPath);
  if (cached != null) {
    return cached;
  }
  const url = await worktreeRemoteUrl(rootPath);
  const kind = classifyRemoteHost(url, gitlabHosts);
  REMOTE_HOST_KINDS.set(rootPath, kind);
  return kind;
};
