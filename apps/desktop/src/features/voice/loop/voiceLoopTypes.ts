import type { VoiceFocusRef } from '@goodboy/types';

export type VoiceTurnItem =
  | {
      readonly kind: 'read';
      readonly tool: string;
      readonly label: string;
      readonly concluded: string;
      readonly isUntrusted: boolean;
    }
  | { readonly kind: 'action'; readonly stepIndex: number }
  | {
      readonly kind: 'choice';
      readonly question: string;
      readonly options: ReadonlyArray<string>;
      readonly picked: number | null;
    }
  | {
      readonly kind: 'answer';
      readonly markdown: string;
      readonly refs: ReadonlyArray<VoiceFocusRef>;
      readonly asOf: string | null;
    }
  | { readonly kind: 'end'; readonly text: string };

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
