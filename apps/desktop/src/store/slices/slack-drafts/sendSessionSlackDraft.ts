import type { IntegrationDraft } from '@goodboy/types';
import {
  sendSlackDraft,
  type SlackSendOutcome,
} from '../../../features/integrations/slack/sendSlackDraft';
import { slackDraftTargetOf } from '../../../features/integrations/slack/slackDraftTargetOf';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import { isAttributionEnabled } from '../../../shared/utils/attribution';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly draft: IntegrationDraft;
  readonly body: string;
};

export const sendSessionSlackDraft = ({ get }: Pick<SliceDeps, 'get'>) => {
  return async ({ draft, body }: Params): Promise<SlackSendOutcome> => {
    const { sessionId, workspaceId } = draft;
    const { outcome, isSettled } = await sendSlackDraft({
      draft,
      body,
      isSigned: isAttributionEnabled({ overrides: get().workspaceOverrides[workspaceId] }),
    });
    if (outcome.kind === 'taken') {
      return outcome;
    }
    announceSessionFact({ kind: 'slack-draft', sessionId });
    await get().followSlackDrafts({ sessionId });
    if (!isSettled) {
      void get().checkSentSlackDrafts();
    }
    const target = slackDraftTargetOf({ draft });
    if (outcome.kind === 'sent' && target?.kind === 'reply') {
      const { channelId, threadTs } = target;
      void get().refreshSlackThread({ workspaceId, channelId, threadTs }, { force: true });
      void get().refreshSlackThreadHeads({ workspaceId, channelId });
    }
    return outcome;
  };
};
