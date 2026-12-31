import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import type { MailChatTurn } from '../../mail/work/mailChatTypes';
import type { MailReader } from '../../mail/work/mailWorkTypes';
import type { UsageSpend } from '../../mail/work/usageSpendOf';
import type { BugLook } from '../bug/bugLookTypes';
import type { TeamThreadMessage } from '../rows/teamRowTypes';
import type { TeamWords } from '../view/teamWordsTypes';
import type { LookSource } from './threadLookTypes';

export type TeamChatTurn = Omit<MailChatTurn, 'accountIds' | 'isReplyAsked' | 'readBy'> & {
  readonly reading: string;
  readonly sources: ReadonlyArray<LookSource>;
  readonly readers: ReadonlyArray<MailReader>;
  readonly spend: UsageSpend;
  readonly isAtLimit: boolean;
  readonly hasMeeting: boolean;
  readonly look: BugLook | null;
};

export type TeamThreadText = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly words: TeamWords;
};
