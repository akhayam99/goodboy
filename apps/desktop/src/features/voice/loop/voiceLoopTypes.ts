import type { VoiceTurnItem } from '@goodboy/types';

export type VoiceLoopStatus = 'working' | 'acting' | 'waiting' | 'done' | 'stopped' | 'failed';

export type VoiceLoop = {
  readonly id: string;
  readonly said: string;
  readonly planId: string | null;
  readonly status: VoiceLoopStatus;
  readonly round: number;
  readonly calls: number;
  readonly isTainted: boolean;
  readonly items: ReadonlyArray<VoiceTurnItem>;
};
