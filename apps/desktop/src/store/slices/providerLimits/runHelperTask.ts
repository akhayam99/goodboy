import {
  planAlternateTaskModel,
  runWithModelFallback,
  type BackgroundAttempt,
  type BackgroundPool,
  type BackgroundResult,
} from '@goodboy/core/providers';
import type { ProviderId, SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { classifyProviderError } from '../../../features/chat/classifyProviderError';
import {
  providersCoolingDown,
  withFailureCooldown,
  withProviderCooldown,
} from '../../../features/providers/taskModelRouting';
import type { GetFn, SetFn } from '../../slice-types';
import { sessionById } from '../sessions/sessionIndex';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { selectBlockedModels } from '../providers/selectBlockedModels';
import { liveEnabledProviders } from '../../runtime/models/liveEnabledProviders';

const HELPER_FAILURE_WINDOW_MS = 3 * 60 * 1000;

const COOLDOWN_FAILURES = ['usage_limit', 'authentication', 'rate_limit'];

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
};

type PoolParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly avoid?: () => ReadonlyArray<ProviderId>;
};

const failingProviders = ({
  get,
  avoid,
}: Pick<PoolParams, 'get' | 'avoid'>): ReadonlyArray<ProviderId> => [
  ...providersCoolingDown({ cooldowns: get().helperProviderFailures ?? {}, nowMs: Date.now() }),
  ...(avoid?.() ?? []),
];

const poolFor = ({ get, sessionId, workspaceId = null, avoid }: PoolParams): BackgroundPool => {
  const session = sessionId == null ? null : sessionById(get().sessions, sessionId);
  return {
    connectedProviders: autoRoutableProviders({ providers: get().providers }),
    enabledProviders: liveEnabledProviders({ state: get(), sessionId, workspaceId }) ?? null,
    coolingDownProviders: [
      ...providersCoolingDown({ cooldowns: get().providerCooldowns, nowMs: Date.now() }),
      ...failingProviders({ get, ...(avoid != null && { avoid }) }),
    ],
    hidden: selectBlockedModels({ state: get() }),
  };
};

const startModel = ({
  get,
  sessionId,
  workspaceId = null,
  first,
  avoid,
}: PoolParams & { first: TaskModelPreference }) => {
  const avoided = avoid != null && { avoid };
  if (!failingProviders({ get, ...avoided }).includes(first.providerId)) {
    return first;
  }
  return (
    planAlternateTaskModel({
      taskModel: first,
      ...poolFor({ get, sessionId, workspaceId, ...avoided }),
    }) ?? first
  );
};

const providersFailingTwice = (
  attempts: ReadonlyArray<BackgroundAttempt>,
): ReadonlyArray<ProviderId> => {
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
}: Params<T>): Promise<BackgroundResult<T>> => {
  const avoided = avoid != null && { avoid };
  const result = await runWithModelFallback({
    first: startModel({ get, sessionId, workspaceId, first, ...avoided }),
    run,
    classify: (message) => classifyProviderError({ message }).kind,
    describe: formatError,
    pool: () => poolFor({ get, sessionId, workspaceId, ...avoided }),
    onFailure: ({ model, error }) => {
      const failure = classifyProviderError({ message: error });
      if (!COOLDOWN_FAILURES.includes(failure.kind)) {
        return;
      }
      set((state) => ({
        providerCooldowns: withFailureCooldown({
          cooldowns: state.providerCooldowns,
          provider: model.providerId,
          failure,
          nowMs: Date.now(),
        }),
      }));
    },
    ...(shouldStop != null && { shouldStop }),
    ...(budgetMs != null && { budgetMs }),
  });
  const flaky = result.ok ? providersFailingTwice(result.attempts) : [];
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
  return result;
};
