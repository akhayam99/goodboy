import {
  classifyProviderError,
  planAlternateTaskModel,
  runWithModelFallback,
  type BackgroundAnswer,
  type BackgroundAttempt,
  type BackgroundMiss,
} from '@goodboy/core/providers';
import type { ProviderId, SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type {
  HelperFailure,
  ProviderStandIn,
} from '../../../features/providers/failure/providerFailureTypes';
import {
  withFailureCooldown,
  withProviderCooldown,
} from '../../../features/providers/taskModelRouting';
import type { GetFn, SetFn } from '../../slice-types';
import { attemptFailureOf } from './attemptFailureOf';
import { helperFailureOf } from './helperFailureOf';
import { helperOutageOf } from './helperOutageOf';
import { helperPoolOf } from './helperPoolOf';
import type { HelperPoolParams } from './helperPoolTypes';
import { helperStandInOf } from './helperStandInOf';
import { noteStandIn } from './noteStandIn';
import { unsteadyProvidersOf } from './unsteadyProvidersOf';

const HELPER_FAILURE_WINDOW_MS = 3 * 60 * 1000;

type Params<T> = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly first: TaskModelPreference;
  readonly run: (model: TaskModelPreference) => Promise<T>;
  readonly shouldStop?: () => boolean;
  readonly budgetMs?: number;
  readonly avoid?: () => ReadonlyArray<ProviderId>;
  readonly isStandInShown?: boolean;
};

type HelperResult<T> =
  | (BackgroundAnswer<T> & Readonly<{ standIn: ProviderStandIn | null }>)
  | (BackgroundMiss & Readonly<{ failure: HelperFailure }>);

type StartParams = HelperPoolParams & {
  readonly first: TaskModelPreference;
};

type RecordParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly attempt: BackgroundAttempt;
};

type AttemptsParams = {
  readonly attempts: ReadonlyArray<BackgroundAttempt>;
};

const startModel = ({ first, ...pool }: StartParams): TaskModelPreference | null => {
  const outage = helperOutageOf({ ...pool, providerId: first.providerId });
  if (outage === null && !unsteadyProvidersOf(pool).includes(first.providerId)) {
    return first;
  }
  const alternate = planAlternateTaskModel({ taskModel: first, ...helperPoolOf(pool) });
  if (alternate !== null) {
    return alternate;
  }
  return outage?.isRefused === true ? null : first;
};

const recordFailure = ({ set, get, attempt }: RecordParams): void => {
  const { cause, providerId } = attemptFailureOf({ attempt });
  if (cause.kind === 'authentication') {
    get().markProviderFailure({ providerId, failure: cause.kind });
    return;
  }
  if (cause.kind !== 'usage_limit' && cause.kind !== 'rate_limit') {
    return;
  }
  set((state) => ({
    providerCooldowns: withFailureCooldown({
      cooldowns: state.providerCooldowns,
      provider: providerId,
      failure: cause,
      nowMs: Date.now(),
    }),
  }));
  get().markProviderFailure({
    providerId,
    failure: cause.kind,
    ...(cause.kind === 'usage_limit' && { resetAtMs: cause.resetAtMs ?? null }),
  });
};

const providersFailingTwice = ({ attempts }: AttemptsParams): ReadonlyArray<ProviderId> => {
  const counts = new Map<ProviderId, number>();
  for (const attempt of attempts) {
    counts.set(attempt.model.providerId, (counts.get(attempt.model.providerId) ?? 0) + 1);
  }
  return [...counts].flatMap(([provider, count]) => (count > 1 ? [provider] : []));
};

export const runHelperTask = async <T>({
  set,
  get,
  sessionId,
  workspaceId = null,
  first,
  run,
  shouldStop,
  budgetMs,
  avoid,
  isStandInShown = false,
}: Params<T>): Promise<HelperResult<T>> => {
  const pool = { get, sessionId, workspaceId, ...(avoid != null && { avoid }) };
  const start = startModel({ ...pool, first });
  if (start === null) {
    const failure = helperFailureOf({ ...pool, first, attempts: [] });
    return { ok: false, error: failure.line, failure, model: first, attempts: [] };
  }
  const result = await runWithModelFallback({
    first: start,
    run,
    classify: (message) => classifyProviderError({ message }).kind,
    describe: formatError,
    pool: () => helperPoolOf(pool),
    onFailure: (attempt) => recordFailure({ set, get, attempt }),
    ...(shouldStop != null && { shouldStop }),
    ...(budgetMs != null && { budgetMs }),
  });
  const { attempts } = result;
  if (!result.ok) {
    return { ...result, failure: helperFailureOf({ ...pool, first, attempts }) };
  }
  const flaky = providersFailingTwice({ attempts });
  if (flaky.length > 0) {
    set((state) => ({
      helperProviderFailures: flaky.reduce(
        (windows, provider) =>
          withProviderCooldown({
            cooldowns: windows,
            provider,
            cooldownUntilMs: Date.now() + HELPER_FAILURE_WINDOW_MS,
          }),
        state.helperProviderFailures ?? {},
      ),
    }));
  }
  const answeredBy = result.model.providerId;
  const standIn = helperStandInOf({ ...pool, first, attempts, answeredBy });
  if (standIn !== null && !isStandInShown) {
    noteStandIn({ get, standIn });
  }
  return { ...result, standIn };
};
