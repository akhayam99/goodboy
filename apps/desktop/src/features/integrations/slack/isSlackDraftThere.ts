import type { IntegrationDraft } from '@goodboy/types';
import { appendAttribution } from '../../../shared/utils/attribution';
import { slackHasReply } from './client';
import { slackDraftTargetOf } from './slackDraftTargetOf';

type Params = {
  readonly draft: Pick<IntegrationDraft, 'workspaceId' | 'target' | 'verb'>;
  readonly body: string;
  readonly sinceTs: string;
};

export const isSlackDraftThere = async ({ draft, body, sinceTs }: Params): Promise<boolean> => {
  const target = slackDraftTargetOf({ draft });
  if (target === null || target.kind === 'reaction') {
    return false;
  }
  return slackHasReply({
    workspaceId: draft.workspaceId,
    channelId: target.channelId,
    threadTs: target.threadTs,
    sinceTs,
    texts: [body, appendAttribution({ body, isEnabled: true, syntax: 'mrkdwn' })],
  });
};
