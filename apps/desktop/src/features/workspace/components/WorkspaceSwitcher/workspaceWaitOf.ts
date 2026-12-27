import type { WorkspaceAttentionEntry } from '../../../../store/slices/sidebar/state';
import { needYouWords } from '../../needYouWords';

type Params = {
  readonly attention: WorkspaceAttentionEntry | null;
  readonly hasUnread: boolean;
  readonly isInOtherWindow: boolean;
};

export type WorkspaceWait = {
  readonly tone: 'warning' | 'unread' | null;
  readonly words: string;
  readonly spoken: string;
};

const OTHER_WINDOW = 'In another window';
const NEW_ACTIVITY = 'New activity';

export const workspaceWaitOf = ({
  attention,
  hasUnread,
  isInOtherWindow,
}: Params): WorkspaceWait | null => {
  const place = isInOtherWindow ? [OTHER_WINDOW.toLowerCase()] : [];
  if (attention !== null && attention.count > 0) {
    const count = needYouWords({ count: attention.count });
    const reasons = attention.reasonWords.join(', ');
    return {
      tone: 'warning',
      words: [reasons === '' ? count : reasons, ...place].join(', '),
      spoken: [reasons === '' ? count : `${count}: ${reasons}`, ...place].join(', '),
    };
  }
  if (isInOtherWindow) {
    return {
      tone: hasUnread ? 'unread' : null,
      words: OTHER_WINDOW,
      spoken: [...place, ...(hasUnread ? [NEW_ACTIVITY.toLowerCase()] : [])].join(', '),
    };
  }
  return hasUnread
    ? {
        tone: 'unread',
        words: NEW_ACTIVITY,
        spoken: NEW_ACTIVITY.toLowerCase(),
      }
    : null;
};
