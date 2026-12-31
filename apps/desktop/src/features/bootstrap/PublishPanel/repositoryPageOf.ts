import { remoteHostNameOf } from '../../../shared/lib/remoteHostNameOf';
import { projectPathFromRemoteUrl } from '../../../shared/utils/remoteHost';
import { NAMES } from '../../../shared/utils/names';

type Params = {
  readonly remoteUrl: string;
};

export type RepositoryPage = {
  readonly url: string;
  readonly label: string;
};

export const repositoryPageOf = ({ remoteUrl }: Params): RepositoryPage | null => {
  const host = remoteHostNameOf({ url: remoteUrl });
  const path = projectPathFromRemoteUrl(remoteUrl);
  if (host === null || host === '' || path === null) {
    return null;
  }
  return {
    url: `https://${host}/${path}`,
    label: host === 'github.com' ? NAMES.openOnGitHub : 'Open repository',
  };
};
