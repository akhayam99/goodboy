import type { SessionId } from '@goodboy/types';
import { isOffered } from '../../../shared/platform/isOffered';
import type { GetFn } from '../../slice-types';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { closeBrowserSaves } from './closeBrowserSaves';

type Params = Readonly<{
  get: GetFn;
  sessionId: SessionId;
}>;

export const closeSavesSaid = async ({ get, sessionId }: Params): Promise<void> => {
  if (!isOffered({ thing: 'agentsInBrowser' })) {
    return;
  }
  try {
    await closeBrowserSaves({ get, sessionId });
  } catch (error) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't tell the browser about your message",
      error,
      sessionId,
    });
  }
};
