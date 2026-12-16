export type VoiceLanguage = 'auto' | 'it' | 'en' | 'es' | 'fr' | 'de';

export type MicPermission = 'granted' | 'denied' | 'undetermined';

export type VoiceMicState = 'ready' | 'listening' | 'working' | 'blocked' | 'downloading';

export type StartedCapture = {
  readonly captureId: string;
};

export type VoiceTranscript = {
  readonly captureId: string;
  readonly text: string;
  readonly language: string;
  readonly isFinal: boolean;
  readonly error?: string;
};

export type VoiceMicStatePayload = {
  readonly state: VoiceMicState;
};

export type VoiceLevelPayload = {
  readonly level: number;
};
