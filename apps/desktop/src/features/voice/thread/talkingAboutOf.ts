import type { VoiceThreadRecord } from '@goodboy/types';
import { isThreadLive } from './isThreadLive';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string | null;
  readonly now: number;
};

export const talkingAboutOf = ({ thread, workspaceId, now }: Params): string | null => {
  if (thread === null || !isThreadLive({ thread, workspaceId, now })) {
    return null;
  }
  const shown = thread.focus.slice(0, VOICE_THREAD_LIMITS.labelsShown).map((ref) => ref.label);
  if (shown.length === 0) {
    return null;
  }
  const more = thread.focus.length > shown.length ? ' …' : '';
  return `${shown.join(' · ')}${more}`;
};
