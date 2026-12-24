import {
  limitsChipOf,
  mergeLayers,
  providersProvenOpen,
  providerLoad,
  providerRoom,
  ROOM_RECENT_WINDOW_MS,
  type CandidateInputs,
  type CandidateRoom,
} from '@goodboy/core/providers';
import type { ProviderAgentTurns } from '@goodboy/db';
import type { ProviderId, ProviderLimits, SessionId, WorkspaceId } from '@goodboy/types';
import { workflowAvailabilitySnapshot } from '../../../features/workflows/workflowAvailabilitySnapshot';
import type { AppStore } from '../../store';
import { selectNoAccessModels } from '../../slices/providers/selectNoAccessModels';
import { atLimitAfterRuns } from './atLimitAfterRuns';
import { runningAgentsOf } from './runningAgentsOf';
import { selectModelContext, type ModelState } from './selectModelContext';
import { unavailableProvidersOf } from './unavailableProvidersOf';

export type CandidateState = ModelState &
  Pick<
    AppStore,
    | 'providerCooldowns'
    | 'budgetAlerts'
    | 'providerStrikes'
    | 'providerAvailability'
    | 'sessionPhaseRuns'
    | 'runRouting'
  >;

type ReadingParams = {
  readonly providerId: ProviderId;
  readonly limits: ProviderLimits | undefined;
  readonly isProven: boolean;
  readonly nowMs: number;
};

const readingKept = ({
  providerId,
  limits,
  isProven,
  nowMs,
}: ReadingParams): ProviderLimits | undefined => {
  if (!isProven || limits === undefined) {
    return limits;
  }
  return limitsChipOf({ providerId, limits, nowMs }).state === 'out' ? undefined : limits;
};

type Params = {
  readonly state: CandidateState;
  readonly sessionId?: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly nowMs: number;
  readonly turns: ReadonlyArray<ProviderAgentTurns>;
};

export const selectCandidateInputs = ({
  state,
  sessionId = null,
  workspaceId = null,
  nowMs,
  turns,
}: Params): CandidateInputs => {
  const scope = selectModelContext({ state, sessionId, workspaceId, nowMs });
  const merged = mergeLayers(scope.layers);
  const providers = state.providers ?? [];
  const connected = providers
    .filter((provider) => provider.connection === 'connected')
    .map((provider) => provider.id);
  const availability = workflowAvailabilitySnapshot({
    providers,
    cooldowns: state.providerCooldowns ?? {},
    alerts: state.budgetAlerts ?? [],
    hidden: null,
    sessionId,
    isRunBudgetBlocked: false,
    nowMs,
  });
  const load = providerLoad({
    finished: turns,
    running: runningAgentsOf({ state }),
    sinceMs: nowMs - ROOM_RECENT_WINDOW_MS,
  });
  const proven = providersProvenOpen({
    limits: state.providerLimits ?? {},
    runs: turns,
    strikes: state.providerStrikes ?? {},
  });
  const room: Partial<Record<ProviderId, CandidateRoom>> = Object.fromEntries(
    connected.map((providerId) => [
      providerId,
      providerRoom({
        providerId,
        limits: readingKept({
          providerId,
          limits: state.providerLimits?.[providerId],
          isProven: proven.includes(providerId),
          nowMs,
        }),
        cleanTurns: turns
          .filter((turn) => turn.provider === providerId)
          .reduce((sum, turn) => sum + turn.cleanTurns, 0),
        load: load[providerId] ?? 0,
        lastRateLimitAtMs: state.providerStrikes?.[providerId] ?? null,
        nowMs,
      }),
    ]),
  );
  const unavailable = unavailableProvidersOf({ availability: state.providerAvailability });
  const signedOut = providers
    .filter((provider) => provider.isSignInRefused === true)
    .map((provider) => provider.id);
  const { context } = scope;
  const noAccess = selectNoAccessModels({ state });
  const modelWeights =
    scope.workspaceId === null
      ? null
      : (state.workspaceOverrides?.[scope.workspaceId]?.modelWeights ?? null);
  return {
    defaultProvider: merged.defaultProviderId ?? context.defaultProvider ?? 'anthropic',
    connected,
    ...(context.atLimit != null && {
      atLimit: atLimitAfterRuns({ state, atLimit: context.atLimit, turns }),
    }),
    ...(context.hidden != null && { hidden: context.hidden }),
    ...(Object.keys(noAccess).length > 0 && { noAccess }),
    ...(context.cliVersions != null && { cliVersions: context.cliVersions }),
    ...(context.learned != null && { learned: context.learned }),
    ...(modelWeights != null && { modelWeights }),
    ...(merged.providerPool !== null && { policy: merged.providerPool }),
    coolingDown: availability.coolingDownProviders,
    budgetBlocked: availability.budgetBlockedProviders,
    signedOut,
    breakerOpen: providers
      .filter(
        (provider) =>
          provider.connection === 'connected' &&
          !signedOut.includes(provider.id) &&
          (provider.isBreakerOpen === true || unavailable.includes(provider.id)),
      )
      .map((provider) => provider.id),
    runProviders: null,
    room,
    load,
    rolePins: merged.roleModels,
  };
};
