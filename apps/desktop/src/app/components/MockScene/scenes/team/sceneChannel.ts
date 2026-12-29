import type { TeamChannel, TeamMessage } from '../../../../../features/team/rows/teamSnapshot';

type SceneThread = {
  readonly head: TeamMessage;
  readonly replies?: ReadonlyArray<TeamMessage>;
  readonly lastReadTs?: string;
};

type Params = {
  readonly channelId: string;
  readonly name: string;
  readonly threads?: ReadonlyArray<SceneThread>;
  readonly isRead?: boolean;
  readonly failure?: string;
};

const READ_AGO_MS = 25_000;

export const sceneChannel = ({
  channelId,
  name,
  threads = [],
  isRead = true,
  failure,
}: Params): TeamChannel => ({
  channelId,
  name,
  kind: 'public',
  revision: 1,
  lastReadTs: null,
  repliesReadTo: null,
  isFirstPassOver: isRead,
  readAt: isRead ? Date.now() - READ_AGO_MS : null,
  failure: failure ?? null,
  messages: threads.map(({ head }) => head),
  threads: threads.map(({ head, replies = [], lastReadTs }) => ({
    threadTs: head.ts,
    lastReadTs: lastReadTs ?? null,
    readToTs: replies.at(-1)?.ts ?? head.ts,
    messages: [head, ...replies],
  })),
});
