import type { VoiceThreadRecord } from '@goodboy/types';
import { isThreadLive } from './isThreadLive';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string | null;
};

export const hasTopicOf = ({ thread, workspaceId }: Params): boolean =>
  thread !== null &&
  isThreadLive({ thread, workspaceId }) &&
  (thread.turns.length > 0 || thread.focus.length > 0 || thread.summary !== '');
