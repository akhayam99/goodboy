import { formatError } from '@goodboy/ui';
import { voiceEngineWarm } from './commands/voiceEngineWarm';

export const warmSpeechEngine = (): void => {
  void voiceEngineWarm().catch((error: unknown) =>
    console.warn(
      `voice engine warm start failed, the first phrase loads it: ${formatError(error)}`,
    ),
  );
};
