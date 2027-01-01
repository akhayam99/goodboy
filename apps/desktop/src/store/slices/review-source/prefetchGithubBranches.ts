import { BRANCH_BATCH_SIZE, isGithubUnreachable, listPrsForBranches } from '@goodboy/core/github';
import type { MountId, ProjectId, PullRequestState, WorkspaceId } from '@goodboy/types';
import { tauriGhRunner } from '../../../features/integrations/github/github';
import { runWithLimit } from '../../../shared/utils/runWithLimit';
import { REVIEW_REFRESH_CONCURRENCY } from './requestRefreshConcurrency';

const MIN_BRANCHES_PER_BATCH = 2;

export const ASK_AGAIN_AFTER_MS = 4_000;

export type GithubSweepTarget = Readonly<{
  mountId: MountId;
  repoSlug: string;
  branch: string;
  cwd: string;
  workspaceId: WorkspaceId;
  projectId: ProjectId;
}>;

type Params = Readonly<{
  targets: ReadonlyArray<GithubSweepTarget>;
}>;

export type PrefetchedRequest =
  | { readonly kind: 'listed'; readonly requests: ReadonlyArray<PullRequestState> }
  | { readonly kind: 'out'; readonly error: Error };

type Batch = Readonly<{
  members: ReadonlyArray<GithubSweepTarget>;
}>;

type Prefetched = Map<MountId, PrefetchedRequest>;

type AskParams = Readonly<{
  batch: Batch;
  prefetched: Prefetched;
}>;

type OutParams = AskParams & {
  readonly error: Error;
};

type AskAgainParams = Readonly<{
  batches: ReadonlyArray<Batch>;
  prefetched: Prefetched;
}>;

const batchesOf = ({ targets }: Params): ReadonlyArray<Batch> => {
  const branches = [...new Set(targets.map((target) => target.branch))];
  if (branches.length < MIN_BRANCHES_PER_BATCH) {
    return [];
  }
  const count = Math.ceil(branches.length / BRANCH_BATCH_SIZE);
  return Array.from({ length: count }, (_, index) => {
    const start = index * BRANCH_BATCH_SIZE;
    const asked = new Set(branches.slice(start, start + BRANCH_BATCH_SIZE));
    return { members: targets.filter((target) => asked.has(target.branch)) };
  });
};

const askBatch = async ({ batch, prefetched }: AskParams): Promise<Error | null> => {
  const [first] = batch.members;
  if (first === undefined) {
    return null;
  }
  try {
    const byBranch = await listPrsForBranches({
      runner: tauriGhRunner,
      repo: first.repoSlug,
      branches: batch.members.map((member) => member.branch),
      opts: { cwd: first.cwd, workspaceId: first.workspaceId, projectId: first.projectId },
    });
    for (const member of batch.members) {
      const requests = byBranch?.get(member.branch);
      if (requests !== undefined) {
        prefetched.set(member.mountId, { kind: 'listed', requests });
      }
    }
    return null;
  } catch (error) {
    if (error instanceof Error && isGithubUnreachable({ error })) {
      return error;
    }
    throw error;
  }
};

const markOut = ({ batch, prefetched, error }: OutParams): void => {
  for (const member of batch.members) {
    prefetched.set(member.mountId, { kind: 'out', error });
  }
};

const askAgain = async ({ batches, prefetched }: AskAgainParams): Promise<void> => {
  const [probe, ...rest] = batches;
  if (probe === undefined) {
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, ASK_AGAIN_AFTER_MS));
  const stillOut = await askBatch({ batch: probe, prefetched });
  if (stillOut !== null) {
    batches.forEach((batch) => markOut({ batch, prefetched, error: stillOut }));
    return;
  }
  await runWithLimit({
    tasks: rest.map((batch) => async (): Promise<void> => {
      const error = await askBatch({ batch, prefetched });
      if (error !== null) {
        markOut({ batch, prefetched, error });
      }
    }),
    limit: REVIEW_REFRESH_CONCURRENCY,
  });
};

export const prefetchGithubBranches = async ({
  targets,
}: Params): Promise<ReadonlyMap<MountId, PrefetchedRequest>> => {
  const byRepo = new Map<string, Array<GithubSweepTarget>>();
  for (const target of targets) {
    const members = byRepo.get(target.repoSlug) ?? [];
    members.push(target);
    byRepo.set(target.repoSlug, members);
  }
  const prefetched: Prefetched = new Map();
  const unanswered: Array<Batch> = [];
  const tasks = [...byRepo.values()].map((members) => async (): Promise<void> => {
    const batches = batchesOf({ targets: members });
    for (const [index, batch] of batches.entries()) {
      if ((await askBatch({ batch, prefetched })) !== null) {
        unanswered.push(...batches.slice(index));
        return;
      }
    }
  });
  await runWithLimit({ tasks, limit: REVIEW_REFRESH_CONCURRENCY });
  await askAgain({ batches: unanswered, prefetched });
  return prefetched;
};
