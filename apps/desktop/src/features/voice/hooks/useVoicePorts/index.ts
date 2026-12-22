import { useMemo } from 'react';
import type { VoicePorts } from '../../../commands/voicePorts';
import { voicePortsOf } from '../../voicePortsOf';
import { useVoiceEnv } from '../useVoiceEnv';

export const useVoicePorts = (): VoicePorts => {
  const env = useVoiceEnv();
  return useMemo(() => voicePortsOf({ env }), [env]);
};
