import type { VoiceThreadRecord } from '@goodboy/types';

type Params = {
  readonly thread: VoiceThreadRecord | null;
  readonly workspaceId: string | null;
};

export const isThreadLive = ({ thread, workspaceId }: Params): boolean =>
  thread !== null && workspaceId !== null && thread.workspaceId === workspaceId;
