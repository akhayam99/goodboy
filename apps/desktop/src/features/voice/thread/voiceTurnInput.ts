import type { VoiceFocusRef } from '@goodboy/types';

export type VoiceTurnInput = {
  readonly id: string;
  readonly said: string;
  readonly headline: string;
  readonly outcome: string;
  readonly refs: ReadonlyArray<VoiceFocusRef>;
  readonly isTainted?: boolean;
};
