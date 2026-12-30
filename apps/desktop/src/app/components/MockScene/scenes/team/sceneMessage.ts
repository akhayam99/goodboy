import type { TeamMessage, TeamReaction } from '../../../../../features/team/rows/teamSnapshot';

type Params = {
  readonly ts: string;
  readonly by: string | null;
  readonly text: string;
  readonly threadTs?: string;
  readonly robotName?: string;
  readonly fileNames?: ReadonlyArray<string>;
  readonly replies?: ReadonlyArray<TeamMessage>;
  readonly reactions?: ReadonlyArray<TeamReaction>;
};

export const sceneMessage = ({
  ts,
  by,
  text,
  threadTs,
  robotName,
  fileNames = [],
  replies = [],
  reactions = [],
}: Params): TeamMessage => ({
  ts,
  threadTs: threadTs ?? null,
  userId: by,
  robotName: robotName ?? null,
  isRobot: robotName !== undefined,
  isPostedByApp: robotName !== undefined,
  isAttachmentText: false,
  text,
  fileNames,
  subtype: null,
  replyCount: replies.length,
  latestReplyTs: replies.at(-1)?.ts ?? null,
  reactions,
});
