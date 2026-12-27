import type { SessionMountView } from '@goodboy/types';

type Params = {
  readonly views: ReadonlyArray<SessionMountView>;
  readonly name: string;
};

export const areasNamedBy = ({ views, name }: Params): ReadonlyArray<SessionMountView> => {
  const byId = views.filter((view) => view.id === name);
  if (byId.length > 0) {
    return byId;
  }
  const byName = views.filter((view) => view.mountName === name);
  const attached = byName.filter((view) => view.isAttached);
  return attached.length > 0 ? attached : byName.slice(0, 1);
};
