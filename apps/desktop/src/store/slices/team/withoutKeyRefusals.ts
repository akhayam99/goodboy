import type { WorkspaceId } from '@goodboy/types';
import { slackKeyFixOf } from '../../../features/integrations/slack/slackKeyFixOf';
import { slackUnsureOf } from '../../../features/integrations/slack/slackUnsureOf';
import type { TeamReply, TeamState } from './state';

type Params = Pick<TeamState, 'teamReplies'> & {
  readonly workspaceId: WorkspaceId;
};

type ReplyParams = {
  readonly reply: TeamReply;
};

const freedReplyOf = ({ reply }: ReplyParams): TeamReply => {
  if (slackKeyFixOf({ refusal: reply.refusal }) === null) {
    return reply;
  }
  return reply.step === 'unsure'
    ? { ...reply, refusal: slackUnsureOf({ error: null }) }
    : { ...reply, step: 'writing', refusal: null, sinceTs: null };
};

export const withoutKeyRefusals = ({
  teamReplies,
  workspaceId,
}: Params): TeamState['teamReplies'] =>
  Object.fromEntries(
    Object.entries(teamReplies).map(([key, reply]) => [
      key,
      reply !== undefined && key.startsWith(`${workspaceId}:`) ? freedReplyOf({ reply }) : reply,
    ]),
  );
