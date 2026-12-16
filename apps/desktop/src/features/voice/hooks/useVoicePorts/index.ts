import { useMemo } from 'react';
import { useActionEnv } from '../../../actions/useActionEnv';
import { COMMAND_MAP } from '../../../commands/map/commandMap';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { screenOf } from '../../../commands/screenOf';
import { seedUnderstand } from '../../seedUnderstand';
import { focusRefsOfPlan } from '../../thread/focusRefsOfPlan';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';

export const useVoicePorts = (): VoicePorts => {
  const env = useActionEnv({ origin: 'palette' });
  return useMemo(
    () => ({
      commands: COMMAND_MAP,
      resolveArgs: resolveSpokenArgs,
      understand: seedUnderstand,
      env,
      readScreen: () => screenOf({ state: useAppStore.getState() }),
      readWorkspace: () => voiceWorkspaceOf({ state: useAppStore.getState() }),
      focusOf: ({ plan, state }) =>
        focusRefsOfPlan({ plan, commands: COMMAND_MAP, state, now: Date.now() }),
    }),
    [env],
  );
};
