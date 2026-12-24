import type { VoiceFocusRef, VoiceTurnAsked } from '@goodboy/types';

export type VoiceTurnInput = {
  readonly id: string;
  readonly said: string;
  readonly headline: string;
  readonly outcome: string;
  readonly refs: ReadonlyArray<VoiceFocusRef>;
  readonly isTainted?: boolean;
  readonly steps?: ReadonlyArray<string>;
  readonly reads?: ReadonlyArray<string>;
  readonly answer?: string;
  readonly asked?: VoiceTurnAsked;
  readonly rows?: ReadonlyArray<VoiceFocusRef>;
  readonly tools?: ReadonlyArray<string>;
};
