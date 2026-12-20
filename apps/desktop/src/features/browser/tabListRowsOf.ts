import type { SessionId } from '@goodboy/types';
import type { BrowserTab } from '../../store/slices/browser/types';
import { hostOf } from './hostOf';
import { savedTitleOf } from './savedTitleOf';
import type { BrowserPageGroup, BrowserTabListScope, CommandGroup, CommandTabRow } from './types';

type TabParams = {
  readonly tab: BrowserTab;
};

type IdParams = {
  readonly tabId: string;
};

type Params = {
  readonly groups: ReadonlyArray<BrowserPageGroup>;
  readonly sessionId: SessionId;
  readonly scope: BrowserTabListScope;
  readonly titleOf: (params: TabParams) => string;
  readonly isAsleep: (params: TabParams) => boolean;
  readonly isClosed: (params: TabParams) => boolean;
  readonly isElsewhere: (params: IdParams) => boolean;
};

type GroupParams = {
  readonly group: BrowserPageGroup;
  readonly sessionId: SessionId;
};

type WordParams = {
  readonly tab: BrowserTab;
  readonly isHere: boolean;
  readonly isAsleep: (params: TabParams) => boolean;
  readonly isClosed: (params: TabParams) => boolean;
};

const HERE_LABEL = 'This session';
const OTHER_WINDOW_WORDS = 'Open in another window';

const isHereGroup = ({ group, sessionId }: GroupParams): boolean =>
  group.sessionId === sessionId && !group.isPins;

const listRankOf = ({ group, sessionId }: GroupParams): number => {
  if (isHereGroup({ group, sessionId })) {
    return 0;
  }
  return group.isPins ? 2 : 1;
};

const listWordOf = ({ tab, isHere, isAsleep, isClosed }: WordParams): string | null => {
  if (!isHere) {
    return null;
  }
  if (isClosed({ tab })) {
    return 'reloads';
  }
  return isAsleep({ tab }) ? 'asleep' : null;
};

export const tabListRowsOf = ({
  groups,
  sessionId,
  scope,
  titleOf,
  isAsleep,
  isClosed,
  isElsewhere: isTabElsewhere,
}: Params): ReadonlyArray<CommandGroup> => {
  const ordered = groups
    .filter((group) => scope === 'all' || isHereGroup({ group, sessionId }))
    .sort(
      (left, right) =>
        listRankOf({ group: left, sessionId }) - listRankOf({ group: right, sessionId }),
    );
  const seen = new Set<string>();
  const listed = ordered.map((group): CommandGroup => {
    const isHere = group.sessionId === sessionId;
    const rows: Array<CommandTabRow> = [];
    for (const tab of group.tabs) {
      if (seen.has(tab.id)) {
        continue;
      }
      seen.add(tab.id);
      const isElsewhere = !isHere && !group.isPins && isTabElsewhere({ tabId: tab.id });
      rows.push({
        kind: 'tab',
        key: `tab:${tab.id}`,
        tab,
        sessionId: group.sessionId,
        title: isHere ? titleOf({ tab }) : savedTitleOf({ tab }),
        address: hostOf({ url: tab.url }),
        place: isElsewhere ? OTHER_WINDOW_WORDS : null,
        isPin: group.isPins,
        isHere,
        isElsewhere,
        word: listWordOf({ tab, isHere, isAsleep, isClosed }),
        canClose: !group.isPins,
      });
    }
    return {
      key: group.key,
      label: isHereGroup({ group, sessionId }) ? HERE_LABEL : group.label,
      rows,
    };
  });
  return listed.filter((group) => group.rows.length > 0);
};
