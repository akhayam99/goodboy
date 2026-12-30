import {
  brandId,
  type TeamAgentWrite,
  type TeamChannelRead,
  type TeamMark,
  type TeamMarkKind,
  type WorkspaceId,
} from '@goodboy/types';
import { teamRowsOf } from '../teamRowsOf';
import type { TeamRow } from '../teamRowTypes';
import type {
  TeamChannel,
  TeamMessage,
  TeamReach,
  TeamReaction,
  TeamThread,
} from '../teamSnapshot';

export const ME = 'UME';
export const ADA = 'UADA';
export const OMAR = 'UOMAR';
const CHANNEL = 'C1';
const WORKSPACE = brandId<WorkspaceId>({ value: 'w1' });
const SECONDS_AT_ZERO = 1_798_000_000;

type TimeParams = {
  readonly at: number;
};

export const tsAt = ({ at }: TimeParams): string => `${SECONDS_AT_ZERO + at}.000100`;

export const nowAt = ({ at }: TimeParams): number => (SECONDS_AT_ZERO + at) * 1000;

type SaidParams = {
  readonly at: number;
  readonly by: string | null;
  readonly text?: string;
  readonly thread?: number;
  readonly isRobot?: boolean;
  readonly isPostedByApp?: boolean;
  readonly isAttachmentText?: boolean;
  readonly subtype?: string;
  readonly replyCount?: number;
  readonly latestReply?: number;
  readonly reactions?: ReadonlyArray<TeamReaction>;
};

export const said = ({
  at,
  by,
  text = 'the build is green',
  thread,
  isRobot = by === null,
  isPostedByApp = false,
  isAttachmentText = false,
  subtype,
  replyCount = 0,
  latestReply,
  reactions = [],
}: SaidParams): TeamMessage => ({
  ts: tsAt({ at }),
  threadTs: thread === undefined ? null : tsAt({ at: thread }),
  userId: by,
  robotName: by === null ? 'ledger-core' : null,
  isRobot,
  isPostedByApp,
  isAttachmentText,
  text,
  fileNames: [],
  subtype: subtype ?? null,
  replyCount,
  latestReplyTs: latestReply === undefined ? null : tsAt({ at: latestReply }),
  reactions,
});

type ReactedParams = {
  readonly name: string;
  readonly by: string;
};

export const reacted = ({ name, by }: ReactedParams): TeamReaction => ({
  name,
  count: 1,
  users: [by],
});

type ThreadParams = {
  readonly messages: ReadonlyArray<TeamMessage>;
  readonly lastRead?: number;
  readonly readTo?: number;
};

export const threadOf = ({ messages, lastRead, readTo }: ThreadParams): TeamThread => ({
  threadTs: messages[0]?.threadTs ?? messages[0]?.ts ?? '',
  lastReadTs: lastRead === undefined ? null : tsAt({ at: lastRead }),
  readToTs: readTo === undefined ? (messages.at(-1)?.ts ?? null) : tsAt({ at: readTo }),
  messages,
});

export const channelOf = (channel: Partial<TeamChannel>): TeamChannel => ({
  channelId: CHANNEL,
  name: 'payments-api',
  kind: 'public',
  withUserIds: [],
  createdTs: null,
  isFound: false,
  revision: 1,
  lastReadTs: null,
  repliesReadTo: null,
  isFirstPassOver: true,
  readAt: null,
  failure: null,
  messages: [],
  threads: [],
  ...channel,
});

export const reachOf = (reach: Partial<TeamReach> = {}): TeamReach => ({
  rights: {
    canReadPrivate: false,
    canReadDirect: false,
    canReadGroupTalks: false,
    canReadMyGroups: false,
    canReply: null,
    canReact: null,
  },
  keyTurn: 1,
  myGroupIds: [],
  talksRead: { done: 0, total: 0 },
  ...reach,
});

type MarkParams = {
  readonly kind: TeamMarkKind;
  readonly at: number;
  readonly thread?: number;
  readonly until?: number;
};

export const markOf = ({ kind, at, thread = 0, until }: MarkParams): TeamMark => ({
  id: `${kind}-${thread}`,
  channelId: CHANNEL,
  threadTs: tsAt({ at: thread }),
  kind,
  lastTs: tsAt({ at }),
  until: until ?? null,
  createdAt: 1,
  updatedAt: 1,
});

type WriteParams = {
  readonly after: number;
  readonly at?: number;
  readonly read?: number;
  readonly thread?: number;
  readonly emoji?: string;
};

export const wroteOf = ({ after, at, read, thread = 0, emoji }: WriteParams): TeamAgentWrite => ({
  id: `write-${after}-${at ?? 'unknown'}`,
  channelId: CHANNEL,
  threadTs: tsAt({ at: thread }),
  kind: emoji === undefined ? 'reply' : 'reaction',
  afterTs: tsAt({ at: after }),
  readTs: read === undefined ? '0' : tsAt({ at: read }),
  messageTs: at === undefined ? null : tsAt({ at }),
  emoji: emoji ?? null,
  name: 'Scout',
});

type RowsParams = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly now: number;
  readonly marks?: ReadonlyArray<TeamMark>;
  readonly writes?: ReadonlyArray<TeamAgentWrite>;
  readonly reads?: ReadonlyArray<TeamChannelRead>;
  readonly start?: number;
  readonly userId?: string;
  readonly myGroupIds?: ReadonlyArray<string>;
};

export const rowsAt = ({
  channels,
  now,
  marks = [],
  writes = [],
  start,
  reads = channels.map((channel) => ({
    channelId: channel.channelId,
    startTs: start === undefined ? '0' : tsAt({ at: start }),
    readTs: '0',
  })),
  userId = ME,
  myGroupIds = [],
}: RowsParams): ReadonlyArray<TeamRow> =>
  teamRowsOf({
    workspaceId: WORKSPACE,
    snapshot: { userId, channels, myGroupIds },
    marks,
    channelReads: reads,
    agentWrites: writes,
    now: nowAt({ at: now }),
  });

type OneParams = Omit<RowsParams, 'channels'> & {
  readonly said: ReadonlyArray<TeamMessage>;
  readonly lastRead?: number;
  readonly channelRead?: number;
};

export const rowOfThread = ({
  said: messages,
  lastRead,
  channelRead,
  ...rest
}: OneParams): TeamRow => {
  const [row] = rowsAt({
    ...rest,
    channels: [
      channelOf({
        lastReadTs: channelRead === undefined ? null : tsAt({ at: channelRead }),
        threads: [threadOf({ messages, ...(lastRead !== undefined && { lastRead }) })],
      }),
    ],
  });
  if (row === undefined) {
    throw new Error('the thread has no row');
  }
  return row;
};
