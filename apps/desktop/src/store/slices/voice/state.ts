import type {
  TaskModelPreference,
  VoiceHistorySource,
  VoiceHistoryStep,
  VoiceThreadRecord,
  VoiceTurnRecord,
  VoiceWatchRecord,
  WorkspaceId,
} from '@goodboy/types';
import { voiceWordsInitialState, type VoiceWordsState } from '../voice-words/state';
import type { HelperFailure } from '../../../features/providers/failure/providerFailureTypes';
import type { ProviderCooldowns } from '../../../features/providers/routing';
import type { NearCommand } from '../../../features/commands/nearCommand';
import type { AskedAbout } from '../../../features/commands/ownWords/askedAbout';
import type { Plan } from '../../../features/commands/plan';
import type { VoiceLoop } from '../../../features/voice/loop/voiceLoopTypes';
import type {
  ReplySpeaking,
  ReplyTold,
  ReplyVoices,
} from '../../../features/voice/reply/replyTypes';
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
  | 'notForMe'
  | 'unheard'
  | 'failed'
  | 'unloaded';

export type VoiceHeard = {
  readonly id: string;
  readonly answersTurnId?: string;
  readonly captureId: string | null;
  readonly said: string;
  readonly pendingWords: string;
  readonly source: VoiceHistorySource;
  readonly language: string | null;
  readonly verdict: VoiceHeardVerdict;
  readonly startedAtMs?: number;
  readonly error: string | null;
  readonly failure?: HelperFailure;
  readonly question?: string;
  readonly nearest?: ReadonlyArray<NearCommand>;
};

export type VoiceDictation = {
  readonly fieldId: string;
  readonly name: string;
  readonly captureId: string | null;
  readonly said: string;
  readonly pendingWords: string;
};

export type VoiceListening = {
  readonly token: string;
  readonly windowLabel: string;
  readonly listenId: string | null;
  readonly state: 'starting' | 'listening' | 'paused';
  readonly isAway: boolean;
  readonly closedPhraseIds: ReadonlyArray<string>;
};

export type VoiceListenNote = {
  readonly text: string;
  readonly isFault: boolean;
};

export type VoiceSpoken = {
  readonly id: string;
  readonly said: string;
  readonly pendingWords: string;
  readonly language: string | null;
  readonly workspaceId: WorkspaceId | null;
  readonly isFinal: boolean;
  readonly startedAtMs: number;
  readonly isOverReply?: boolean;
  readonly workingHeardId: string | null;
};

export type VoiceConfirmWait = {
  readonly planId: string;
  readonly stepIndex: number;
  readonly askedAt: number;
  readonly refusedWord: string | null;
  readonly isCutOff: boolean;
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
  readonly voiceDraft: string;
  readonly voiceThread: VoiceThreadRecord | null;
  readonly voiceTopics: ReadonlyArray<VoiceThreadRecord>;
  readonly voiceConfirmWait: VoiceConfirmWait | null;
  readonly voiceAskedAbout: AskedAbout | null;
  readonly voiceLoop: VoiceLoop | null;
  readonly voiceAnsweredBy: TaskModelPreference | null;
  readonly voiceWorkingBy: TaskModelPreference | null;
  readonly voiceCardDismissedKey: string | null;
  readonly voiceNoticeDismissedKey: string | null;
  readonly voiceSilentProviders: ProviderCooldowns;
  readonly voiceListening: VoiceListening | null;
  readonly voiceListenNote: VoiceListenNote | null;
  readonly voiceSpoken: ReadonlyArray<VoiceSpoken>;
  readonly voiceReplyVoices: ReplyVoices | null;
  readonly voiceReplySpeaking: ReplySpeaking | null;
  readonly voiceReplyNote: ReplyTold | null;
};

export const voiceInitialState: VoiceState & VoiceWordsState = {
  ...voiceWordsInitialState,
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
  voiceDraft: '',
  voiceThread: null,
  voiceTopics: [],
  voiceConfirmWait: null,
  voiceAskedAbout: null,
  voiceLoop: null,
  voiceAnsweredBy: null,
  voiceWorkingBy: null,
  voiceCardDismissedKey: null,
  voiceNoticeDismissedKey: null,
  voiceSilentProviders: {},
  voiceListening: null,
  voiceListenNote: null,
  voiceSpoken: [],
  voiceReplyVoices: null,
  voiceReplySpeaking: null,
  voiceReplyNote: null,
};
