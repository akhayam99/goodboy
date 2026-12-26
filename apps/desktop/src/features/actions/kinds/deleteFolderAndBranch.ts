import type { ActionEnv } from '../types';
import { cleanUpRefusalOf } from './cleanUpRefusalOf';
import { handDeletedBranches } from './handDeletedBranches';
import type { MountFacts } from './mountFacts';
import { restoreFolderAndBranch } from './restoreFolderAndBranch';

type Params = {
  readonly facts: MountFacts;
  readonly env: ActionEnv;
  readonly isOnItsPage: boolean;
};

export const deleteFolderAndBranch = async ({ facts, env, isOnItsPage }: Params): Promise<void> => {
  const outcome = await env.getState().runAfterMergeCleanup({
    sessionId: facts.sessionId,
    mountId: facts.mountId,
    expectedBranch: facts.branch,
    mergedHeadSha: facts.mergedHeadSha ?? null,
    isRequested: true,
    isRemovalRequired: true,
  });
  if (outcome.kind !== 'deleted') {
    throw new Error(cleanUpRefusalOf({ outcome, label: facts.label }));
  }
  handDeletedBranches.add(outcome.deleted.id);
  env.getState().undoable({
    showToast: env.showToast,
    title: `Deleted ${facts.branch}`,
    message: 'Undo brings the branch back in a fresh folder.',
    isSilent: isOnItsPage,
    undo: () =>
      restoreFolderAndBranch({
        getState: env.getState,
        sessionId: facts.sessionId,
        mountId: facts.mountId,
        deletedId: outcome.deleted.id,
      }),
  });
};
