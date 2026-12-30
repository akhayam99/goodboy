import type { WorkspaceId } from '@goodboy/types';
import { slackKeyFixOf } from '../../../features/integrations/slack/slackKeyFixOf';
import type { TeamState } from './state';

type Params = Pick<TeamState, 'teamReplies'> & {
  readonly workspaceId: WorkspaceId;
};

export const withoutKeyRefusals = ({
  teamReplies,
  workspaceId,
}: Params): TeamState['teamReplies'] =>
  Object.fromEntries(
    Object.entries(teamReplies).map(([key, reply]) => {
      const isHeld =
        reply?.step === 'refused' &&
        key.startsWith(`${workspaceId}:`) &&
        slackKeyFixOf({ refusal: reply.refusal }) !== null;
      return [key, isHeld ? { ...reply, step: 'writing', refusal: null, sinceTs: null } : reply];
    }),
  );
