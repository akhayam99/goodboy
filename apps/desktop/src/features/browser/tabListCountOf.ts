import type { SessionId } from '@goodboy/types';
import type { BrowserPageGroup } from './types';

type Params = {
  readonly groups: ReadonlyArray<BrowserPageGroup>;
  readonly sessionId: SessionId;
};

export type TabListCount = {
  readonly total: number;
  readonly hasOthers: boolean;
};

export const tabListCountOf = ({ groups, sessionId }: Params): TabListCount => {
  const ids = new Set(groups.flatMap((group) => group.tabs.map((tab) => tab.id)));
  const hasOthers = groups.some(
    (group) => !group.isPins && group.sessionId !== sessionId && group.tabs.length > 0,
  );
  return { total: ids.size, hasOthers };
};
