import { deleteWorktreeLedgerEntries, recordOrphanWorktrees } from '@goodboy/db';
import type { IsoDateTime, ProjectId, WorkspaceId, WorktreeLedgerEntry } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  worktreeFolderFacts,
  type OrphanWorktree,
  type WorktreeFolderFacts,
} from '../../../features/worktree/worktree';

type LedgerOwner = {
  readonly workspaceId: WorkspaceId | null;
  readonly projectId: ProjectId | null;
};

type Params = {
  readonly repoRoot: string;
  readonly owner: LedgerOwner;
  readonly orphans: ReadonlyArray<OrphanWorktree>;
  readonly ledger: ReadonlyArray<WorktreeLedgerEntry>;
  readonly now: IsoDateTime;
};

const isUnowned = (entry: WorktreeLedgerEntry): boolean =>
  entry.reason === 'orphan' || entry.workspaceId === null || entry.sourceSessionId === null;

type FactsParams = {
  readonly repoRoot: string;
  readonly paths: ReadonlyArray<string>;
};

const factsByPath = async ({
  repoRoot,
  paths,
}: FactsParams): Promise<ReadonlyMap<string, WorktreeFolderFacts>> => {
  const facts = await worktreeFolderFacts({
    requests: paths.map((path) => ({ repoRoot, path })),
  }).catch(() => []);
  return new Map(facts.map((fact) => [fact.path, fact]));
};

export const syncOrphanLedger = async ({
  repoRoot,
  owner,
  orphans,
  ledger,
  now,
}: Params): Promise<void> => {
  const seen = new Set(orphans.map((orphan) => orphan.path));
  const unseen = ledger
    .filter((entry) => entry.repoRoot === repoRoot && isUnowned(entry))
    .filter((entry) => !seen.has(entry.worktreePath));
  const recorded = new Set(ledger.map((entry) => entry.worktreePath));
  const fresh = orphans.filter((orphan) => !recorded.has(orphan.path));
  const facts = await factsByPath({
    repoRoot,
    paths: [...unseen.map((entry) => entry.worktreePath), ...fresh.map((orphan) => orphan.path)],
  });
  const stale = unseen
    .filter((entry) => facts.get(entry.worktreePath)?.reasons.includes('place-away') === false)
    .map((entry) => entry.id);
  await deleteWorktreeLedgerEntries({ db: tauriDatabase, ids: stale }).catch(() => undefined);
  await recordOrphanWorktrees({
    db: tauriDatabase,
    seenAt: now,
    orphans: orphans.map((orphan) => ({
      repoRoot,
      worktreePath: orphan.path,
      branch: facts.get(orphan.path)?.branch ?? '',
      workspaceId: owner.workspaceId,
      projectId: owner.projectId,
      sizeBytes: null,
    })),
  }).catch(() => undefined);
};
