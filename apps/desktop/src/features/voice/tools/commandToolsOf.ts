import type { VoiceTool } from '@goodboy/core/voice';
import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { voiceCatalogOf } from '../voiceCatalogOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

export const commandToolsOf = ({ commands }: Params): ReadonlyArray<VoiceTool> =>
  voiceCatalogOf({ commands }).map((entry): VoiceTool => ({
    name: entry.id,
    description: entry.description,
    access: 'do',
    isUntrusted: false,
    args: entry.args,
  }));
