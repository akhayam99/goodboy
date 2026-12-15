import type { Plan } from '../../../features/commands/plan';
import type { StepOutcome } from '../../../features/commands/stepOutcome';

export type VoiceMic = 'ready' | 'listening' | 'working' | 'blocked' | 'downloading';

export type VoiceLanguageChoice = 'auto' | 'it' | 'en' | 'es' | 'fr' | 'de';

export type VoiceLanguage = {
  readonly choice: VoiceLanguageChoice;
  readonly detected: string | null;
};

export type VoiceHistoryStatus = 'done' | 'failed' | 'undone';

export type VoiceHistoryEntry = {
  readonly id: string;
  readonly planId: string;
  readonly stepIndex: number;
  readonly commandId: string;
  readonly text: string;
  readonly status: VoiceHistoryStatus;
  readonly reason: string | null;
  readonly undoId: string | null;
  readonly outcome: StepOutcome;
  readonly at: string;
};

export type VoiceState = {
  readonly voiceMic: VoiceMic;
  readonly voiceLanguage: VoiceLanguage;
  readonly voicePlan: Plan | null;
  readonly voiceHistory: ReadonlyArray<VoiceHistoryEntry>;
};

export const voiceInitialState: VoiceState = {
  voiceMic: 'ready',
  voiceLanguage: { choice: 'auto', detected: null },
  voicePlan: null,
  voiceHistory: [],
};
