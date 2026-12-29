import type {
  TeamAgentWrite,
  TeamChannelRead,
  TeamMark,
  TeamPerson,
  WorkspaceId,
} from '@goodboy/types';
import type { TeamRow } from '../../../features/team/rows/teamRowTypes';
import type {
  TeamChannel,
  TeamReach,
  TeamThreadFailure,
} from '../../../features/team/rows/teamSnapshot';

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

export type TeamFailure = 'key' | 'away';

export type TeamReply = Readonly<{
  text: string;
  step: 'writing' | 'sending' | 'refused' | 'unsure';
  reason: string | null;
  sinceTs: string | null;
}>;

export type TeamState = {
  readonly teamFeeds: Readonly<Partial<Record<WorkspaceId, TeamFeed>>>;
  readonly teamFailures: Readonly<Partial<Record<WorkspaceId, TeamFailure>>>;
  readonly teamCameAt: number | null;
  readonly teamLooks: Readonly<Partial<Record<WorkspaceId, number>>>;
  readonly teamReplies: Readonly<Partial<Record<string, TeamReply>>>;
  readonly teamReactions: Readonly<Partial<Record<string, boolean>>>;
};

export const teamInitialState: TeamState = {
  teamFeeds: {},
  teamFailures: {},
  teamCameAt: null,
  teamLooks: {},
  teamReplies: {},
  teamReactions: {},
};
