import { isAutoWriterRole } from '@goodboy/core/auto';
import { listAutoAttemptsOfDelegation, type AutoAttempt, type AutoDelegation } from '@goodboy/db';
import { delegationRoleOf } from '../attemptEnvelope';
import { landingRefusalOf } from '../launchGuard/landingRefusalOf';
import type { RunChanges } from '../mount/placePorts';
import type { ChildTurnEnded } from '../ports';
import type { AgentVerbContext } from '../verbContext';
import type { Attribution } from './reviseParams';
import { scopeOutcomeOf } from './scopeOutcomeOf';

const LISTED_FILES = 50;

type Params = Readonly<{
  ctx: AgentVerbContext;
  delegation: AutoDelegation;
  attempt: AutoAttempt;
  ended: ChildTurnEnded;
  placeId: string;
}>;

const runIdsOf = async ({
  ctx,
  delegation,
  ended,
}: Omit<Params, 'placeId'>): Promise<ReadonlyArray<string>> => {
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const earlier = attempts.flatMap((attempt) => (attempt.runId === null ? [] : [attempt.runId]));
  return [...new Set([...earlier, ...(ended.earlierRunIds ?? []), ended.runId])];
};

const readChanges = async ({
  ctx,
  delegation,
  attempt,
  ended,
  placeId,
}: Params): Promise<RunChanges> => {
  if (!isAutoWriterRole({ role: delegationRoleOf({ delegation }) })) {
    return { kind: 'saved', files: [], patch: null };
  }
  try {
    return await ctx.ports.readRunChanges({
      sessionId: ended.sessionId,
      placeId,
      runIds: await runIdsOf({ ctx, delegation, attempt, ended }),
    });
  } catch {
    return { kind: 'unsaved' };
  }
};

export const folderAttributionOf = async ({
  ctx,
  delegation,
  attempt,
  ended,
  placeId,
}: Params): Promise<Attribution> => {
  const changes = await readChanges({ ctx, delegation, attempt, ended, placeId });
  const files = changes.kind === 'saved' ? changes.files : [];
  const paths = changes.kind === 'saved' ? files.map((file) => file.path) : null;
  const added = files.reduce((sum, file) => sum + (file.added ?? 0), 0);
  const removed = files.reduce((sum, file) => sum + (file.removed ?? 0), 0);
  return {
    changedFiles: files
      .slice(0, LISTED_FILES)
      .map((file) => ({ ...file, ownership: 'attempt' as const })),
    changedTotals: files.length === 0 ? null : { files: files.length, added, removed },
    changedLines: files.length === 0 ? null : added + removed,
    isChangeListUnsaved: changes.kind === 'unsaved',
    setAside: scopeOutcomeOf({
      role: delegationRoleOf({ delegation }),
      isBaselineKnown: true,
      changedPaths: paths,
    }),
    remote: null,
    endHead: null,
    refusal: await landingRefusalOf({
      db: ctx.db,
      delegation,
      attempt,
      changedPaths: paths,
      readPatch: () => Promise.resolve(changes.kind === 'saved' ? changes.patch : null),
    }),
  };
};
