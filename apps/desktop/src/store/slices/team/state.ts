import type {
  TeamAgentWrite,
  TeamChannelRead,
  TeamMark,
  TeamPerson,
  TeamThreadKey,
  WorkspaceId,
} from '@goodboy/types';
import type { SlackRefusal } from '../../../features/integrations/slack/slackRefusalTypes';
import type { MailReader } from '../../../features/mail/work/mailWorkTypes';
import type { TeamRow } from '../../../features/team/rows/teamRowTypes';
import type {
  TeamChannel,
  TeamReach,
  TeamThreadFailure,
} from '../../../features/team/rows/teamSnapshot';
import type { TeamChatTurn } from '../../../features/team/work/teamChatTypes';
import type { CreatedTask } from '../../../features/tracker-create/trackerCreateTypes';

export type TeamWaiting = Readonly<{
  count: number;
  hasNew: boolean;
}>;

export type TeamKept = Readonly<{
  marks: ReadonlyArray<TeamMark>;
  channelReads: ReadonlyArray<TeamChannelRead>;
  agentWrites: ReadonlyArray<TeamAgentWrite>;
}>;

export type TeamFeed = TeamKept &
  Readonly<{
    person: TeamPerson;
    reach: TeamReach;
    channels: ReadonlyArray<TeamChannel>;
    threadFailures: ReadonlyArray<TeamThreadFailure>;
    rows: ReadonlyArray<TeamRow>;
    waiting: TeamWaiting | null;
  }>;

export type TeamFailure = 'key' | 'mac' | 'away';

export type TeamWayOffer = Readonly<{
  turnId: string | null;
  count: number;
}>;

export type TeamDraft = Readonly<{
  readBy: MailReader;
  sources: string;
  readToTs: string | null;
  before: TeamReply | null;
  wayOffer: TeamWayOffer | null;
}>;

export type TeamReply = Readonly<{
  text: string;
  step: 'writing' | 'sending' | 'refused' | 'unsure';
  refusal: SlackRefusal | null;
  sinceTs: string | null;
  draft: TeamDraft | null;
}>;

export type TeamAsk = Readonly<{
  key: string;
  goal: string | null;
  turnId: string | null;
  askedAt: number;
}>;

export type TeamAside = Readonly<{
  isOpen: boolean;
  question: string;
  seen: ReadonlyArray<string>;
}>;

export type TeamState = {
  readonly teamFeeds: Readonly<Partial<Record<WorkspaceId, TeamFeed>>>;
  readonly teamFailures: Readonly<Partial<Record<WorkspaceId, TeamFailure>>>;
  readonly teamCameAt: number | null;
  readonly teamLooks: Readonly<Partial<Record<WorkspaceId, number>>>;
  readonly teamReplies: Readonly<Partial<Record<string, TeamReply>>>;
  readonly teamReactions: Readonly<Partial<Record<string, boolean>>>;
  readonly teamChats: Readonly<Partial<Record<string, ReadonlyArray<TeamChatTurn>>>>;
  readonly teamAsides: Readonly<Partial<Record<string, TeamAside>>>;
  readonly teamTasks: Readonly<Partial<Record<string, CreatedTask>>>;
  readonly teamAsks: Readonly<Partial<Record<WorkspaceId, TeamAsk>>>;
  readonly teamOnScreen: Readonly<Partial<Record<WorkspaceId, TeamThreadKey | null>>>;
};

export const teamInitialState: TeamState = {
  teamFeeds: {},
  teamFailures: {},
  teamCameAt: null,
  teamLooks: {},
  teamReplies: {},
  teamReactions: {},
  teamChats: {},
  teamAsides: {},
  teamTasks: {},
  teamAsks: {},
  teamOnScreen: {},
};
