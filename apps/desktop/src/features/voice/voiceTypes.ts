export type SpokenLanguage = 'it' | 'en' | 'es' | 'fr' | 'de';

export type VoiceLanguage = 'auto' | SpokenLanguage;

export type VoiceLanguageHints = {
  readonly offered: ReadonlyArray<SpokenLanguage>;
  readonly settled: SpokenLanguage | null;
};

export type MicPermission = 'granted' | 'denied' | 'undetermined';

export type VoiceMicState = 'ready' | 'listening' | 'working' | 'blocked' | 'downloading';

export type StartedCapture = {
  readonly captureId: string;
};

export type VoiceTranscript = {
  readonly captureId: string;
  readonly committed: string;
  readonly pendingWords: number;
  readonly language: string;
  readonly settled?: string;
  readonly isFinal: boolean;
  readonly error?: string;
};

export type VoiceMicStatePayload = {
  readonly state: VoiceMicState;
};

export type VoiceLevelPayload = {
  readonly level: number;
};
