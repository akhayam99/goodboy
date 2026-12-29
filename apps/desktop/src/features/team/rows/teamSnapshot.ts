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

export type TeamSnapshot = {
  readonly teamId: string;
  readonly userId: string;
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly threadFailures: ReadonlyArray<TeamThreadFailure>;
};
