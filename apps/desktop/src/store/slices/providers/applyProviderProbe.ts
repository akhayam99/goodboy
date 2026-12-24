import { PROVIDER_IDS, type ProviderId } from '@goodboy/types';
import { isApiProvider } from '@goodboy/core/providers';
import {
  buildProviderList,
  type ProviderAuthResults,
  type ProviderStatuses,
} from '../../../features/providers/providers';
import type { AppStore } from '../../store';
import { accountIdOf } from './accountIdOf';
import { accountPlanOf } from './accountPlanOf';
import { clearStaleConnect } from './clearStaleConnect';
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
  readonly statuses: ProviderStatuses;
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
  statuses,
  authResults,
  only,
  isImmediate = false,
  patch = {},
}: Params): boolean => {
  const state = get();
  if (seq <= (state.providerProbeSeq ?? 0)) {
    return false;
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
  for (const id of PROVIDER_IDS) {
    if (only !== undefined && !only.includes(id)) {
      continue;
    }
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
    ...patch,
    authResults,
    providerHealth: next,
    providerProbeSeq: seq,
    providers: overlayProviderHealth({
      providers: buildProviderList(statuses, authResults, credentialProviderIds),
      health: next,
    }).map((item) => (refusedIds.has(item.id) ? { ...item, isSignInRefused: true } : item)),
    providerConnect: clearStaleConnect({ connect: state.providerConnect, authResults }),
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
