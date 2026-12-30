import type { TeamAgentWrite, TeamMark, WorkspaceId } from '@goodboy/types';
import type { TeamMessage } from './teamSnapshot';

export type TeamAuthor = 'me' | 'agent' | 'person' | 'robot';

export type TeamThreadMessage = TeamMessage & {
  readonly author: TeamAuthor;
  readonly hasMyReaction: boolean;
  readonly hasMyAnswer: boolean;
};

export type TeamAgentReplies = ReadonlyMap<string, TeamAgentWrite>;

export type TeamThreadView = {
  readonly threadTs: string;
  readonly head: TeamMessage | null;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly lastReadTs: string | null;
  readonly readToTs: string | null;
  readonly unreadReplyTs: string | null;
};

export type TeamThreadMarks = {
  readonly seen: TeamMark | null;
  readonly done: TeamMark | null;
  readonly later: TeamMark | null;
};

export type TeamWhy = 'named' | 'group' | 'answered' | 'direct' | 'back';

export type TeamReason = {
  readonly why: Exclude<TeamWhy, 'back'>;
  readonly message: TeamThreadMessage;
};

export type TeamPlace = 'forYou' | 'later' | 'channel';

export type TeamRowPerson = {
  readonly userId: string | null;
  readonly robotName: string | null;
  readonly isRobot: boolean;
};

export type TeamRow = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
  readonly kind: 'thread' | 'message' | 'direct';
  readonly place: TeamPlace;
  readonly why: TeamWhy | null;
  readonly reasonTs: string | null;
  readonly reasonText: string | null;
  readonly until: number | null;
  readonly person: TeamRowPerson;
  readonly title: string;
  readonly titleFiles: ReadonlyArray<string>;
  readonly repliesCount: number;
  readonly lastTs: string;
  readonly fetchedTs: string;
  readonly readUpToTs: string;
  readonly readInSlackTs: string | null;
  readonly ownTs: string | null;
  readonly isNew: boolean;
  readonly hasPeople: boolean;
  readonly isTitleMine: boolean;
  readonly isFound: boolean;
};
