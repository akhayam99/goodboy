import type { ShellRailMark } from '@goodboy/ui';
import { needYouWords } from '../../needYouWords';

type Params = {
  readonly count: number;
  readonly hasUnreadElsewhere: boolean;
};

type DotMark = Extract<ShellRailMark, { readonly kind: 'dot' }>;

const UNREAD_MARK: DotMark = { kind: 'dot', name: 'activity in another workspace' };

export const workspaceMarkOf = ({ count, hasUnreadElsewhere }: Params): DotMark | null => {
  if (count > 0) {
    return {
      kind: 'dot',
      tone: 'warning',
      name: `${needYouWords({ count })} in other workspaces`,
    };
  }
  return hasUnreadElsewhere ? UNREAD_MARK : null;
};
