import type { SessionMountView } from '@goodboy/types';

type Params = {
  readonly views: ReadonlyArray<SessionMountView>;
};

export const nameOneOfAreas = ({ views }: Params): string =>
  `Name one by its id: ${views.map((view) => `${view.id} (${view.mountName ?? 'unnamed'})`).join(', ')}`;
