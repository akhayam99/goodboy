import type { ShellRailMark } from '@goodboy/ui';
import { ArrowDownToLine } from '@goodboy/ui/icons';
import { needYouWords } from '../../needYouWords';
import type { RepoEntryFacts } from '../RepoEntry/repoEntryFactsOf';

type Params = {
  readonly count: number;
  readonly tone: 'danger' | 'warning' | null;
  readonly hasUnreadElsewhere: boolean;
  readonly behind: RepoEntryFacts;
};

const UNREAD_MARK: ShellRailMark = { kind: 'dot', name: 'activity in another workspace' };

export const workspaceMarkOf = ({
  count,
  tone,
  hasUnreadElsewhere,
  behind,
}: Params): ShellRailMark | null => {
  if (tone !== null && count > 0) {
    return {
      kind: 'count',
      count,
      tone,
      name: `${needYouWords({ count })} in other workspaces`,
    };
  }
  if (behind.behindCount > 0) {
    return {
      kind: 'count',
      count: behind.behindCount,
      tone: 'neutral',
      icon: ArrowDownToLine,
      name: behind.name,
    };
  }
  return hasUnreadElsewhere ? UNREAD_MARK : null;
};
