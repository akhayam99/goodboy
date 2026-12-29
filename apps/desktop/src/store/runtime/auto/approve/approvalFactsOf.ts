import {
  storedOwnTextOf,
  storedUserOriginOf,
  type ApprovalMessageFact,
  type ApprovalPlanFact,
} from '@goodboy/core/auto';
import {
  getAutoArtifact,
  listAutoArtifactVersions,
  listAutoOutbox,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import { brandId, type ArtifactId } from '@goodboy/types';
import { treeArtifacts } from '../treeArtifacts';

type Params = Readonly<{
  db: Database;
  tree: AutoTree;
  artifactId: string;
}>;

export type ApprovalFacts = Readonly<{
  plan: ApprovalPlanFact | null;
  messages: ReadonlyArray<ApprovalMessageFact>;
}>;

export const approvalFactsOf = async ({ db, tree, artifactId }: Params): Promise<ApprovalFacts> => {
  const id = brandId<ArtifactId>({ value: artifactId });
  const entries = await treeArtifacts({ db, treeId: tree.id });
  const entry = entries.find((candidate) => candidate.artifactId === artifactId) ?? null;
  const registered = await getAutoArtifact({ db, artifactId: id });
  const outbox = (
    await listAutoOutbox({ db, treeId: tree.id, states: ['pending', 'claimed', 'accepted'] })
  ).filter((row) => row.generation === tree.generation);
  const messages = outbox.map((row): ApprovalMessageFact => ({
    id: String(row.id),
    kind: row.kind,
    origin: storedUserOriginOf({ value: row.payload }),
    hasOwnWords: storedOwnTextOf({ value: row.payload }) !== '',
    createdAt: row.createdAt,
    acceptedRunId: row.acceptedRunId,
  }));
  if (
    entry === null ||
    entry.kind !== 'plan' ||
    registered === null ||
    registered.treeId !== tree.id
  ) {
    return { plan: null, messages };
  }
  const versions = await listAutoArtifactVersions({ db, artifactId: id });
  const version = versions.find((candidate) => candidate.revision === entry.revision);
  const readyAt =
    version?.createdAt ?? (entry.revision === 1 ? registered.createdAt : entry.updatedAt);
  return {
    plan: { artifactId, revision: entry.revision, readyAt, status: entry.status },
    messages,
  };
};
