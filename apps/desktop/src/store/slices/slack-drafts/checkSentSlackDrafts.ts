import { checkSentSlackDrafts as checkSentDrafts } from '../../../features/integrations/slack/checkSentSlackDrafts';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import type { SliceDeps } from '../../slice-types';

export const checkSentSlackDrafts = ({ get }: Pick<SliceDeps, 'get'>) => {
  return async (): Promise<void> => {
    try {
      await checkSentDrafts({
        onSettled: ({ sessionId }) => {
          announceSessionFact({ kind: 'slack-draft', sessionId });
          void get().followSlackDrafts({ sessionId });
        },
      });
    } catch (error: unknown) {
      console.warn('checking the sent Slack drafts failed', error);
    }
  };
};
