import type { VoiceContext, VoicePromptInput } from '@goodboy/core/voice';
import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import { voiceCatalogOf } from '../../../../features/voice/voiceCatalogOf';
import { voiceScreenOf } from '../../../../features/voice/voiceScreenOf';
import { voiceShortlistOf } from './voiceShortlistOf';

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
}: Params): VoicePromptInput => {
  const screen = voiceScreenOf({ state, sessionId });
  const near = voiceShortlistOf({ commands, text, area: screen.place });
  const nearIds = new Set(near.map((command) => command.id));
  const ordered = [...near, ...commands.filter((command) => !nearIds.has(command.id))];
  return {
    catalog: voiceCatalogOf({ commands: ordered }).map((entry) => ({
      ...entry,
      isNear: nearIds.has(entry.id),
    })),
    screen,
    utterance: text,
    language,
    ...(context === undefined ? {} : { context }),
  };
};
