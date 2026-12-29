export const TEAM_MARK_KINDS = ['seen', 'done', 'later', 'waiting'] as const;
export type TeamMarkKind = (typeof TEAM_MARK_KINDS)[number];

export const TEAM_AGENT_WRITE_KINDS = ['reply', 'reaction'] as const;
export type TeamAgentWriteKind = (typeof TEAM_AGENT_WRITE_KINDS)[number];

export type TeamPerson = Readonly<{
  source: 'slack';
  teamId: string;
  userId: string;
}>;

export type TeamThreadKey = Readonly<{
  channelId: string;
  threadTs: string;
}>;

export type TeamMark = TeamThreadKey &
  Readonly<{
    id: string;
    kind: TeamMarkKind;
    lastTs: string;
    until: number | null;
    createdAt: number;
    updatedAt: number;
  }>;

export type TeamMarkPress = TeamThreadKey &
  Readonly<{
    person: TeamPerson;
    kind: 'done' | 'later';
    pressedAt: number;
    before: ReadonlyArray<TeamMark>;
  }>;

export type TeamChannelRead = Readonly<{
  channelId: string;
  startTs: string;
  readTs: string;
}>;

export type TeamAgentWrite = TeamThreadKey &
  Readonly<{
    id: string;
    kind: TeamAgentWriteKind;
    afterTs: string;
    readTs: string;
    messageTs: string | null;
    emoji: string | null;
    name: string;
  }>;
