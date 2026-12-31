import type { SessionId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const closeBrowserSaves = async ({ get, sessionId }: Params): Promise<void> => {
  const start = get().browserStarts[sessionId];
  const isNotLentYet = start?.step === 'offered' || start?.step === 'opening';
  if (isNotLentYet && start.cover !== undefined) {
    get().cancelBrowserStart({ sessionId, delegationId: start.delegationId });
  }
  await invokeCommand<null>('browser_saves_close', { args: { sessionId } });
};
