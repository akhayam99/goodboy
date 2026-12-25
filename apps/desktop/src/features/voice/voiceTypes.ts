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

export type StartedListening = {
  readonly listenId: string;
};

export type VoicePhrase = {
  readonly id: string;
  readonly startedAtMs: number;
  readonly endedAtMs: number;
};

export type VoiceTranscript = {
  readonly captureId: string;
  readonly committed: string;
  readonly pendingWords: string;
  readonly language: string;
  readonly settled?: string;
  readonly isFinal: boolean;
  readonly phrase?: VoicePhrase;
  readonly isOverReply?: boolean;
  readonly error?: string;
};

export type VoiceListenState = 'listening' | 'paused' | 'stopped';

export type VoiceListenStop = 'quiet' | 'stopped' | 'blocked' | 'device_lost' | 'moved' | 'meeting';

export type VoiceListenStatePayload = {
  readonly listenId: string;
  readonly state: VoiceListenState;
  readonly reason?: VoiceListenStop;
};

export type VoiceMicStatePayload = {
  readonly state: VoiceMicState;
};

export type VoiceLevelPayload = {
  readonly level: number;
};
