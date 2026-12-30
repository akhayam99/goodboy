import type { VoiceTool } from './tools/voiceTool';
import type { VoiceContext, VoicePlanArg, VoiceScreen } from './voiceTypes';

export type VoiceOnlyIf = {
  readonly step: number;
  readonly outcome: 'ok' | 'failed';
};

export type VoiceToolCall = {
  readonly tool: string;
  readonly args: { readonly [name: string]: VoicePlanArg };
  readonly onlyIf?: VoiceOnlyIf;
};

export type VoiceToolResult = {
  readonly tool: string;
  readonly argsLine: string;
  readonly text: string;
  readonly isUntrusted: boolean;
};

export type VoiceTurnAnswer =
  | {
      readonly kind: 'calls';
      readonly looks: ReadonlyArray<VoiceToolCall>;
      readonly dos: ReadonlyArray<VoiceToolCall>;
      readonly isFinal: boolean;
      readonly heard?: string;
    }
  | {
      readonly kind: 'ask';
      readonly question: string;
      readonly options: ReadonlyArray<string>;
      readonly heard?: string;
    }
  | {
      readonly kind: 'say';
      readonly text: string;
      readonly targets: ReadonlyArray<string>;
      readonly heard?: string;
    }
  | {
      readonly kind: 'clarify';
      readonly question: string;
      readonly targets?: ReadonlyArray<string>;
    }
  | { readonly kind: 'notUnderstood' }
  | { readonly kind: 'notForMe' };

export type VoiceTurnParsed =
  VoiceTurnAnswer | { readonly kind: 'invalid'; readonly error: string };

export type VoiceTurnInput = {
  readonly tools: ReadonlyArray<VoiceTool>;
  readonly shortlist?: ReadonlyArray<string>;
  readonly screen: VoiceScreen;
  readonly utterance: string;
  readonly language: string | null;
  readonly context?: VoiceContext;
  readonly watches: ReadonlyArray<string>;
  readonly openConfirm: string | null;
  readonly round: number;
  readonly callsLeft: number;
  readonly results: ReadonlyArray<VoiceToolResult>;
  readonly isTainted: boolean;
  readonly sentResults?: number;
  readonly isSpoken?: boolean;
  readonly isOpenMic?: boolean;
};
