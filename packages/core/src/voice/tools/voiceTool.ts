import type { VoiceCatalogArg } from '../voiceTypes';

export type VoiceToolAccess = 'look' | 'do' | 'ask' | 'say';

export type VoiceTool = {
  readonly name: string;
  readonly description: string;
  readonly access: VoiceToolAccess;
  readonly isUntrusted: boolean;
  readonly args: ReadonlyArray<VoiceCatalogArg>;
  readonly isClosed?: boolean;
};

export type VoiceToolRegistry = ReadonlyArray<VoiceTool>;
