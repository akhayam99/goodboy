export type TeamReaction = {
  readonly name: string;
  readonly count: number;
  readonly users: ReadonlyArray<string>;
};

export type TeamMessage = {
  readonly ts: string;
  readonly threadTs: string | null;
  readonly userId: string | null;
  readonly robotName: string | null;
  readonly isRobot: boolean;
  readonly isPostedByApp: boolean;
  readonly isAttachmentText: boolean;
  readonly text: string;
  readonly fileNames: ReadonlyArray<string>;
  readonly subtype: string | null;
  readonly replyCount: number;
  readonly latestReplyTs: string | null;
  readonly reactions: ReadonlyArray<TeamReaction>;
};

export type TeamThread = {
  readonly threadTs: string;
  readonly lastReadTs: string | null;
  readonly readToTs: string | null;
  readonly messages: ReadonlyArray<TeamMessage>;
};

export type TeamChannelKind = 'public' | 'private' | 'direct' | 'group';

export type TeamChannel = {
  readonly channelId: string;
  readonly name: string;
  readonly kind: TeamChannelKind;
  readonly withUserIds: ReadonlyArray<string>;
  readonly createdTs: string | null;
  readonly isFound: boolean;
  readonly revision: number;
  readonly lastReadTs: string | null;
  readonly repliesReadTo: string | null;
  readonly isFirstPassOver: boolean;
  readonly readAt: number | null;
  readonly failure: string | null;
  readonly messages: ReadonlyArray<TeamMessage>;
  readonly threads: ReadonlyArray<TeamThread>;
};

export type TeamThreadFailure = {
  readonly channelId: string;
  readonly threadTs: string;
  readonly kind: string;
};

export type TeamRights = {
  readonly canReadPrivate: boolean;
  readonly canReadDirect: boolean;
  readonly canReadGroupTalks: boolean;
  readonly canReadMyGroups: boolean;
  readonly canReply: boolean | null;
  readonly canReact: boolean | null;
};

export type TeamReach = {
  readonly rights: TeamRights;
  readonly keyTurn: number;
  readonly myGroupIds: ReadonlyArray<string>;
  readonly talksRead: {
    readonly done: number;
    readonly total: number;
  };
};

export type TeamSnapshot = TeamReach & {
  readonly teamId: string;
  readonly userId: string;
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly threadFailures: ReadonlyArray<TeamThreadFailure>;
};
