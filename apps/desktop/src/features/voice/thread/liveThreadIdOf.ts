import type { VoiceThreadRecord } from '@goodboy/types';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string | null;
};

export const liveThreadIdOf = ({ thread, workspaceId }: Params): string | null =>
  thread !== null && workspaceId !== null && thread.workspaceId === workspaceId ? thread.id : null;
