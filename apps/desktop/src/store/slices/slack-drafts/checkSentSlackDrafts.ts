import { checkSentSlackDrafts as checkSentDrafts } from '../../../features/integrations/slack/checkSentSlackDrafts';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import type { SliceDeps } from '../../slice-types';

export const checkSentSlackDrafts = ({ get }: Pick<SliceDeps, 'get'>) => {
  let running: Promise<void> | null = null;
  let isAskedAgain = false;

  const checkOnce = async (): Promise<void> => {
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

  const checkUntilQuiet = async (): Promise<void> => {
    do {
      isAskedAgain = false;
      await checkOnce();
    } while (isAskedAgain);
    running = null;
  };

  return (): Promise<void> => {
    if (running !== null) {
      isAskedAgain = true;
      return running;
    }
    running = checkUntilQuiet();
    return running;
  };
};
