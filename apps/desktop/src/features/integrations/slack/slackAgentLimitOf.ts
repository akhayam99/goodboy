import type { SlackIntegrationConfig } from '@goodboy/types';
import type { TeamRights } from '../../team/rows/teamSnapshot';

type Params = {
  readonly rights: Pick<TeamRights, 'canReply' | 'canReact'> | null;
  readonly policy: Pick<SlackIntegrationConfig['agentPolicy'], 'reply' | 'react'>;
};

export const slackAgentLimitOf = ({ rights, policy }: Params): string | null => {
  const isReplyLost = policy.reply !== 'never' && rights?.canReply === false;
  const isReactLost = policy.react !== 'never' && rights?.canReact === false;
  if (isReplyLost && isReactLost) {
    return "This key can only read Slack, so agents can't reply or react.";
  }
  if (isReplyLost) {
    return "This key can't send messages, so agents can't reply.";
  }
  return isReactLost ? "This key can't add reactions, so agents can't react." : null;
};
