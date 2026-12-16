import type { MountRequestView } from '../mountRowModel';

type Params = {
  readonly request: MountRequestView;
};

export const requestIdentityKeyOf = ({ request }: Params): string => {
  const identity = request.identity;
  if (identity === null) {
    return `${request.provider}|${request.url}|${request.number}`;
  }
  return `${identity.provider}|${identity.host}|${identity.repoSlug}|${identity.prNumber}`;
};
