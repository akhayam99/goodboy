import { providerFlags } from '@goodboy/core/providers';
import {
  PROVIDER_IDS,
  type SessionId,
  type TaskModelPreference,
  type WorkspaceId,
} from '@goodboy/types';
import { autoRoutableProviders } from '../../../../features/providers/autoRoutableProviders';
import { resolutionAsTask } from '../../../../features/providers/resolutionAsTask';
import { providersCoolingDown } from '../../../../features/providers/taskModelRouting';
import { liveEnabledProviders } from '../../../runtime/models/liveEnabledProviders';
import { selectModelContext, type ModelState } from '../../../runtime/models/selectModelContext';
import { selectResolution } from '../../../runtime/models/selectResolution';
import type { AppStore } from '../../../store';
import { isWarmable } from './isWarmable';

type VoiceModelState = ModelState &
  Partial<Pick<AppStore, 'providerCooldowns' | 'helperProviderFailures'>>;

type Params = {
  readonly state: VoiceModelState;
  readonly sessionId?: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly nowMs?: number;
};

export const selectVoiceModel = ({
  state,
  sessionId = null,
  workspaceId = null,
  nowMs = Date.now(),
}: Params): TaskModelPreference => {
  const slot = { kind: 'task', id: 'voice_coordinator' } as const;
  const resolution = selectResolution({ state, sessionId, workspaceId, slot });
  const picked = resolutionAsTask({ resolution });
  if (resolution.source !== 'auto' || isWarmable({ model: picked })) {
    return picked;
  }
  const routable = autoRoutableProviders({ providers: state.providers ?? [] });
  const enabled = liveEnabledProviders({ state, sessionId, workspaceId });
  const atLimit =
    selectModelContext({ state, sessionId, workspaceId, nowMs }).context.atLimit ?? [];
  const cooling = [
    ...providersCoolingDown({ cooldowns: state.providerCooldowns ?? {}, nowMs }),
    ...providersCoolingDown({ cooldowns: state.helperProviderFailures ?? {}, nowMs }),
  ];
  const warmable = PROVIDER_IDS.filter(
    (id) =>
      providerFlags({ id }).canWarmVoice &&
      routable.includes(id) &&
      (enabled === undefined || enabled.includes(id)) &&
      !cooling.includes(id) &&
      !atLimit.includes(id),
  );
  for (const id of warmable) {
    const alternative = selectResolution({
      state,
      sessionId,
      workspaceId,
      slot,
      providers: [id],
    });
    if (alternative.provider === id && alternative.source === 'auto') {
      return resolutionAsTask({ resolution: alternative });
    }
  }
  return picked;
};
