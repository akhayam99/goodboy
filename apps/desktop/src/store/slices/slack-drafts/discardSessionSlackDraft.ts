import type { IntegrationDraft } from '@goodboy/types';
import { discardSlackDraft } from '../../../features/integrations/slack/drafts';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly draft: IntegrationDraft;
};

export const discardSessionSlackDraft = ({ get }: Pick<SliceDeps, 'get'>) => {
  return async ({ draft }: Params): Promise<boolean> => {
    const { sessionId } = draft;
    const isDiscarded = await discardSlackDraft({ draft });
    if (isDiscarded) {
      announceSessionFact({ kind: 'slack-draft', sessionId });
    }
    await get().followSlackDrafts({ sessionId });
    return isDiscarded;
  };
};
