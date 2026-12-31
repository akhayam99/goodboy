import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { isApiProvider } from '@goodboy/core/providers';
import {
  buildProviderList,
  type AuthState,
  type ProviderAuthResults,
  type ProviderStatus,
} from '../../../features/providers/providers';
import type { AppStore } from '../../store';
import { accountIdOf } from './accountIdOf';
import { accountPlanOf } from './accountPlanOf';
import { clearStaleConnect } from './clearStaleConnect';
import { heldStatusOf } from './heldStatusOf';
import { logProviderStanding } from './logProviderStanding';
import { overlayProviderHealth } from './overlayProviderHealth';
import {
  INITIAL_HEALTH_MAP,
  probeOutcomeOf,
  reduceProviderHealth,
  type HealthEvent,
  type ProviderHealth,
  type ProviderHealthMap,
} from './providerHealth';
import type { GetFn, SetFn } from './types';

let lastTakenSeq = 0;

export const takeProbeSeq = (): number => {
  lastTakenSeq += 1;
  return lastTakenSeq;
};

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly seq: number;
  readonly statuses: Partial<Readonly<Record<ProviderId, ProviderStatus | null>>>;
  readonly authResults: ProviderAuthResults;
  readonly only?: ReadonlyArray<ProviderId>;
  readonly isImmediate?: boolean;
  readonly patch?: Partial<AppStore>;
};

type Logged = {
  readonly providerId: ProviderId;
  readonly event: HealthEvent;
};

export const applyProviderProbe = ({
  set,
  get,
  seq,
  statuses: readStatuses,
  authResults: readAuthResults,
  only = PROVIDER_IDS,
  isImmediate = false,
  patch = {},
}: Params): boolean => {
  const state = get();
  const appliedSeqs = state.providerProbeSeqs ?? {};
  const applied = only.filter((id) => seq > (appliedSeqs[id] ?? 0));
  if (applied.length === 0) {
    return false;
  }
  const statuses: Record<ProviderId, ProviderStatus | null> = {
    anthropic: heldStatusOf({ state, id: 'anthropic' }),
    cursor: heldStatusOf({ state, id: 'cursor' }),
    codex: heldStatusOf({ state, id: 'codex' }),
    gemini: heldStatusOf({ state, id: 'gemini' }),
    copilot: heldStatusOf({ state, id: 'copilot' }),
    opencode: heldStatusOf({ state, id: 'opencode' }),
    openrouter: heldStatusOf({ state, id: 'openrouter' }),
    moonshot: heldStatusOf({ state, id: 'moonshot' }),
    custom: heldStatusOf({ state, id: 'custom' }),
    acp: heldStatusOf({ state, id: 'acp' }),
  };
  const authResults: Partial<Record<ProviderId, AuthState | null>> = { ...state.authResults };
  const providerProbeSeqs = { ...appliedSeqs };
  for (const id of applied) {
    statuses[id] = readStatuses[id] ?? null;
    authResults[id] = readAuthResults[id] ?? null;
    providerProbeSeqs[id] = seq;
  }
  const at = Date.now();
  const credentialProviderIds = new Set<ProviderId>([
    ...(state.providerCredentials ?? []).map((item) => item.providerId),
    ...((state.customProviders ?? []).length > 0 ? (['custom'] as const) : []),
    ...((state.acpAgents ?? []).length > 0 ? (['acp'] as const) : []),
  ]);
  const previous: ProviderHealthMap = state.providerHealth ?? INITIAL_HEALTH_MAP;
  const next: Record<ProviderId, ProviderHealth> = { ...previous };
  const logged: Logged[] = [];
  for (const id of applied) {
    const outcome = probeOutcomeOf({
      id,
      status: statuses[id],
      auth: authResults[id] ?? null,
      hasCredential: credentialProviderIds.has(id),
      isApi: isApiProvider({ id }),
    });
    if (outcome === null) {
      continue;
    }
    const result = reduceProviderHealth({
      health: previous[id],
      action: { type: 'probe', at, outcome, isImmediate },
    });
    next[id] = result.health;
    for (const event of result.events) {
      logged.push({ providerId: id, event });
    }
  }
  const refusedIds = new Set(
    state.providers.filter((item) => item.isSignInRefused === true).map((item) => item.id),
  );
  set({
    providerStatus: statuses.anthropic,
    cursorStatus: statuses.cursor,
    codexStatus: statuses.codex,
    geminiStatus: statuses.gemini,
    ...patch,
    authResults,
    providerHealth: next,
    providerProbeSeqs,
    providers: overlayProviderHealth({
      providers: buildProviderList(statuses, authResults, credentialProviderIds),
      health: next,
    }).map((item) => (refusedIds.has(item.id) ? { ...item, isSignInRefused: true } : item)),
    providerConnect: clearStaleConnect({
      connect: state.providerConnect,
      authResults,
      readIds: applied,
    }),
  });
  for (const id of PROVIDER_IDS) {
    const accountId = accountIdOf({ providers: get().providers, providerId: id });
    const isOtherAccount =
      accountId !== '' &&
      (get().listedModels ?? []).some(
        (entry) => entry.providerId === id && entry.accountId !== accountId,
      );
    if (isOtherAccount) {
      void get()
        .forgetListedModels({ providerId: id })
        .catch((error: unknown) => console.warn('forgetting the listed models failed', error));
    }
    const plan = accountPlanOf({ state: get(), providerId: id });
    const isStale =
      plan !== null &&
      (get().unavailableModels ?? []).some(
        (entry) => entry.providerId === id && entry.plan !== null && entry.plan !== plan,
      );
    if (isStale) {
      void get()
        .clearModelsOfOtherPlan({ providerId: id, plan })
        .catch((error: unknown) => console.warn('clearing refused models failed', error));
    }
  }
  for (const { providerId, event } of logged) {
    logProviderStanding({ providerId, event });
  }
  return true;
};
