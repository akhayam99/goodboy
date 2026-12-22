import type { AutoTreeView } from './state';
import { leadPushMomentOf } from './leadPushMomentOf';

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly mountId: string;
};

export const isLeadPushingOf = ({ views, mountId }: Params): boolean =>
  leadPushMomentOf({ views, mountId }) !== null;
