import type {
  TaskModelPreference,
  VoiceHistorySource,
  VoiceHistoryStep,
  VoiceThreadRecord,
  VoiceTurnRecord,
  VoiceWatchRecord,
} from '@goodboy/types';
import type { ProviderCooldowns } from '../../../features/providers/routing';
import type { NearCommand } from '../../../features/commands/nearCommand';
import type { Plan } from '../../../features/commands/plan';
import type { VoiceLoop } from '../../../features/voice/loop/voiceLoopTypes';
import type { SpokenLanguage } from '../../../features/voice/voiceTypes';

export type VoiceMic = 'ready' | 'listening' | 'working' | 'blocked' | 'downloading';

export type VoiceLanguageChoice = 'auto' | 'it' | 'en' | 'es' | 'fr' | 'de';

export type VoiceLanguage = {
  readonly choice: VoiceLanguageChoice;
  readonly detected: string | null;
  readonly settled: SpokenLanguage | null;
  readonly spoken: ReadonlyArray<SpokenLanguage>;
};

export type VoiceHistoryStepEntry = VoiceHistoryStep & {
  readonly undoId: string | null;
};

export type VoiceTurnEntry = Omit<VoiceTurnRecord, 'steps'> & {
  readonly steps: ReadonlyArray<VoiceHistoryStepEntry>;
};

export type VoiceHeardVerdict =
  | 'idle'
  | 'listening'
  | 'working'
  | 'planned'
  | 'notUnderstood'
  | 'unheard'
  | 'failed'
  | 'unloaded';

export type VoiceHeard = {
  readonly id: string;
  readonly captureId: string | null;
  readonly said: string;
  readonly pendingWords: number;
  readonly source: VoiceHistorySource;
  readonly language: string | null;
  readonly verdict: VoiceHeardVerdict;
  readonly error: string | null;
  readonly question?: string;
  readonly nearest?: ReadonlyArray<NearCommand>;
};

export type VoiceDictation = {
  readonly fieldId: string;
  readonly name: string;
  readonly captureId: string | null;
  readonly said: string;
  readonly pendingWords: number;
};

export type VoiceConfirmWait = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly askedAt: number;
  readonly refusedWord: string | null;
};

export type VoiceState = {
  readonly voiceMic: VoiceMic;
  readonly voiceLanguage: VoiceLanguage;
  readonly voicePlan: Plan | null;
  readonly voiceTurns: Readonly<Record<string, VoiceTurnEntry>>;
  readonly voiceTurnIds: ReadonlyArray<string>;
  readonly voiceWatches: Readonly<Record<string, VoiceWatchRecord>>;
  readonly hasVoiceWatchesLoaded: boolean;
  readonly voiceHeard: VoiceHeard | null;
  readonly voiceDictation: VoiceDictation | null;
  readonly voiceLevel: number;
  readonly voicePeekId: string | null;
  readonly voiceDraft: string;
  readonly voiceThread: VoiceThreadRecord | null;
  readonly voiceTopics: ReadonlyArray<VoiceThreadRecord>;
  readonly voiceConfirmWait: VoiceConfirmWait | null;
  readonly voiceLoop: VoiceLoop | null;
  readonly voiceAnsweredBy: TaskModelPreference | null;
  readonly voiceSilentProviders: ProviderCooldowns;
};

export const voiceInitialState: VoiceState = {
  voiceMic: 'ready',
  voiceLanguage: { choice: 'auto', detected: null, settled: null, spoken: [] },
  voicePlan: null,
  voiceTurns: {},
  voiceTurnIds: [],
  voiceWatches: {},
  hasVoiceWatchesLoaded: false,
  voiceHeard: null,
  voiceDictation: null,
  voiceLevel: 0,
  voicePeekId: null,
  voiceDraft: '',
  voiceThread: null,
  voiceTopics: [],
  voiceConfirmWait: null,
  voiceLoop: null,
  voiceAnsweredBy: null,
  voiceSilentProviders: {},
};
