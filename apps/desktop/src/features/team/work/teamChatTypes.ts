import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import type { MailChatTurn } from '../../mail/work/mailChatTypes';
import type { TeamThreadMessage } from '../rows/teamRowTypes';
import type { TeamWords } from '../view/teamWordsTypes';

export type TeamChatTurn = Omit<MailChatTurn, 'accountIds' | 'isReplyAsked'> & {
  readonly cover: string | null;
};

export type TeamThreadText = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly words: TeamWords;
};
