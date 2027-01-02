import type { MountId, SessionId } from '@goodboy/types';
import { runWithLimit } from '../../../shared/utils/runWithLimit';
import type { SliceDeps } from '../../slice-types';
import type { SweepRequestsParams } from './types';
import { listSessionPrFetches, resolveSessionPrFetch } from '../github/resolveSessionPrFetch';
import { mountRequestsInFlight, type MountTarget } from '../project-mounts/mountRequests';
import { waitForIdle } from '../search-index/scheduleIdle';
import { mountFetchFactsOf } from './mountFetchFactsOf';
import type { GithubSweepTarget, PrefetchedRequest } from './prefetchGithubBranches';
import { prefetchOptionsOf } from './prefetchOptionsOf';
import { refreshMountRequests } from './refreshMountRequests';
import { refreshMountThreads } from './refreshMountThreads';
import { REVIEW_REFRESH_CONCURRENCY } from './requestRefreshConcurrency';
import { showMountsLoading, type LoadingMount } from './showMountsLoading';

const SWEEP_OPTIONS = { silent: true, retries: 1 } as const;

const FORCED_OPTIONS = { force: true } as const;

const MIN_GITHUB_TARGETS_TO_BATCH = 2;

type Prefetched = ReadonlyMap<MountId, PrefetchedRequest>;

type RunParams = { readonly prefetched: Prefetched };

const NO_PREFETCH: Prefetched = new Map();

type AskedParams = Pick<SliceDeps, 'get'> & {
  readonly sessionId: SessionId;
  readonly mount: MountTarget;
};

const isBranchAsked = ({ get, sessionId, mount }: AskedParams): boolean => {
  const now = resolveSessionPrFetch({ state: get(), sessionId, mountId: mount.id })?.mount;
  return now?.branch === mount.branch && now.repoSlug === mount.repoSlug;
};

type SweepMatchingParams = SliceDeps & {
  readonly options: SweepRequestsParams;
  readonly openSessionId: SessionId | null;
  readonly onlySessionId: SessionId | null;
  readonly skippedSessionId: SessionId | null;
};

const sweepMatching = ({
  set,
  get,
  options,
  openSessionId,
  onlySessionId,
  skippedSessionId,
}: SweepMatchingParams): Promise<void> => {
  const { shouldSkipUnknownRequest = false, isForced = false } = options;
  const { sessions } = get();
  const baseOptions = isForced ? FORCED_OPTIONS : SWEEP_OPTIONS;
  const tasks: Array<(prefetched: Prefetched) => Promise<void>> = [];
  const githubTargets: Array<GithubSweepTarget> = [];
  const loadingMounts: Array<LoadingMount> = [];
  for (const session of sessions) {
    if (onlySessionId !== null && session.id !== onlySessionId) {
      continue;
    }
    if (session.id === skippedSessionId) {
      continue;
    }
    for (const target of listSessionPrFetches({ state: get(), sessionId: session.id })) {
      const mountId = target.mount.id;
      if (options.mountIds !== undefined && !options.mountIds.includes(mountId)) {
        continue;
      }
      const facts = mountFetchFactsOf({
        state: get(),
        workspaceId: session.workspaceId,
        mount: target.mount,
      });
      if (facts.isHostAvailable !== true || (!isForced && facts.isEnded)) {
        continue;
      }
      if (shouldSkipUnknownRequest && facts.fetchedAt !== null && !facts.hasRequest) {
        continue;
      }
      const repoSlug = target.mount.repoSlug;
      if (facts.host === 'github' && repoSlug !== null && repoSlug !== '') {
        loadingMounts.push({ sessionId: session.id, mount: target.mount });
        githubTargets.push({
          mountId,
          repoSlug,
          branch: target.mount.branch,
          cwd: target.cwd,
          workspaceId: session.workspaceId,
          projectId: target.mount.projectId,
        });
      }
      tasks.push(async (prefetched) => {
        const request = isBranchAsked({ get, sessionId: session.id, mount: target.mount })
          ? prefetched.get(mountId)
          : undefined;
        await refreshMountRequests({
          get,
          host: facts.host,
          sessionId: session.id,
          options: {
            ...baseOptions,
            mountId,
            ...prefetchOptionsOf({ request }),
          },
        });
        if (session.id !== openSessionId) {
          return;
        }
        await refreshMountThreads({
          set,
          get,
          host: facts.host,
          sessionId: session.id,
          options: { ...baseOptions, mountId },
        });
      });
    }
  }
  if (tasks.length === 0) {
    return Promise.resolve();
  }
  const run = ({ prefetched }: RunParams): Promise<void> =>
    runWithLimit({
      tasks: tasks.map((task) => () => task(prefetched)),
      limit: REVIEW_REFRESH_CONCURRENCY,
    }).then(() => undefined);
  if (githubTargets.length < MIN_GITHUB_TARGETS_TO_BATCH) {
    return run({ prefetched: NO_PREFETCH });
  }
  const stopShowing = showMountsLoading({ set, mounts: isForced ? loadingMounts : [] });
  return import('./prefetchGithubBranches')
    .then(({ prefetchGithubBranches }) => prefetchGithubBranches({ targets: githubTargets }))
    .catch(() => NO_PREFETCH)
    .then((prefetched) => run({ prefetched }))
    .finally(stopShowing);
};

const sweepScheduled = ({ set, get }: SliceDeps) => {
  return (options: SweepRequestsParams): Promise<void> => {
    const { sessionId, isCurrentFirst = false } = options;
    const openSessionId = get().currentSessionId;
    const sweep = { set, get, options, openSessionId };
    if (sessionId !== undefined) {
      return sweepMatching({ ...sweep, onlySessionId: sessionId, skippedSessionId: null });
    }
    if (!isCurrentFirst || openSessionId === null) {
      return sweepMatching({ ...sweep, onlySessionId: null, skippedSessionId: null });
    }
    return sweepMatching({ ...sweep, onlySessionId: openSessionId, skippedSessionId: null })
      .then(() => waitForIdle())
      .then(() =>
        sweepMatching({ ...sweep, onlySessionId: null, skippedSessionId: openSessionId }),
      );
  };
};

export const sweepRequests = ({ set, get }: SliceDeps) => {
  const sweep = sweepScheduled({ set, get });
  return async (options: SweepRequestsParams = {}): Promise<void> => {
    await sweep(options);
    if (options.shouldAwaitInFlight === true) {
      await Promise.allSettled([...mountRequestsInFlight]);
    }
  };
};
