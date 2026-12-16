import type { VoiceContext, VoicePromptInput } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { voiceCatalogOf } from './voiceCatalogOf';
import { voiceScreenOf } from './voiceScreenOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly text: string;
  readonly language: string | null;
  readonly context?: VoiceContext;
};

export const coordinatorInputOf = ({
  commands,
  state,
  sessionId,
  text,
  language,
  context,
}: Params): VoicePromptInput => ({
  catalog: voiceCatalogOf({ commands }),
  screen: voiceScreenOf({ state, sessionId }),
  utterance: text,
  language,
  ...(context === undefined ? {} : { context }),
});
