import { useMemo } from 'react';
import { useActionEnv } from '../../../actions/useActionEnv';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { literalResolveArgs } from '../../literalResolveArgs';
import { seedUnderstand } from '../../seedUnderstand';

export const useVoicePorts = (): VoicePorts => {
  const env = useActionEnv({ origin: 'palette' });
  return useMemo(
    () => ({
      commands: COMMAND_MAP,
      resolveArgs: literalResolveArgs,
      understand: seedUnderstand,
      env,
      readScreen: () => ({ sessionId: useAppStore.getState().currentSessionId }),
    }),
    [env],
  );
};
