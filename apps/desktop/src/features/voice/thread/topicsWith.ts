import type { VoiceThreadRecord } from '@goodboy/types';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly topics: ReadonlyArray<VoiceThreadRecord>;
  readonly thread: VoiceThreadRecord;
};

export const topicsWith = ({ topics, thread }: Params): ReadonlyArray<VoiceThreadRecord> =>
  [
    thread,
    ...topics.filter((topic) => topic.id !== thread.id && topic.workspaceId === thread.workspaceId),
  ]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, VOICE_THREAD_LIMITS.topicsKept);
