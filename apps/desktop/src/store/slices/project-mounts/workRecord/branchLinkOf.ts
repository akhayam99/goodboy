import type { MountPullRequestLink, SessionMountView } from '@goodboy/types';

type Params = {
  readonly links: Readonly<Record<string, MountPullRequestLink>> | undefined;
  readonly view: Pick<SessionMountView, 'id' | 'branch'>;
};

export const branchLinkOf = ({ links, view }: Params): MountPullRequestLink | null => {
  const link = links?.[view.id];
  return link === undefined || link.headBranch !== view.branch ? null : link;
};
