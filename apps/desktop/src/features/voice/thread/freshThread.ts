import type { VoiceThreadRecord } from '@goodboy/types';

type Params = {
  readonly workspaceId: string;
  readonly now: number;
};

export const freshThread = ({ workspaceId, now }: Params): VoiceThreadRecord => {
  const at = new Date(now).toISOString();
  return {
    id: crypto.randomUUID(),
    workspaceId,
    startedAt: at,
    lastAt: at,
    summary: '',
    focus: [],
    turns: [],
  };
};
