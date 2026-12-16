import type { VoiceThreadRecord } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string | null;
  readonly now: number;
};

export const isThreadLive = ({ thread, workspaceId, now }: Params): boolean =>
  thread !== null &&
  workspaceId !== null &&
  thread.workspaceId === workspaceId &&
  now - Date.parse(thread.lastAt) < VOICE_THREAD_LIMITS.staleMs;
