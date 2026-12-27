import type { AskedAbout } from '../../../../features/commands/ownWords/askedAbout';
import { voiceWorkspaceOf } from '../../../../features/voice/voiceWorkspaceOf';
import type { GetFn, SetFn } from '../types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

const REPLY_WINDOW_MS = 10 * 60_000;

export const takeAskedAbout = ({ set, get }: Params): AskedAbout | null => {
  const about = get().voiceAskedAbout;
  if (about === null) {
    return null;
  }
  set({ voiceAskedAbout: null });
  const isOpen = Date.now() - about.askedAt <= REPLY_WINDOW_MS;
  return isOpen && about.workspaceId === voiceWorkspaceOf({ state: get() }) ? about : null;
};
