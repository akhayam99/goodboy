import { deleteSettingIfUnchanged, getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';
import { readWorktreeStatusNow } from '../../../runtime/worktreeStatuses/cache';

type CandidateParams = {
  readonly candidateId: string;
};

type LandingParams = CandidateParams & {
  readonly worktreePath: string;
};

type MarkParams = LandingParams & {
  readonly expectedHead: string;
};

export const workingTreeLandingKeyOf = ({ candidateId }: CandidateParams): string =>
  `resolve.working_tree_landing.${candidateId}`;

export const markWorkingTreeLanding = async ({
  candidateId,
  worktreePath,
  expectedHead,
}: MarkParams): Promise<void> => {
  const status = await readWorktreeStatusNow({ worktreePath, baseBranch: null });
  await setSetting(
    tauriDatabase,
    workingTreeLandingKeyOf({ candidateId }),
    status?.head ?? expectedHead,
  );
};

export const isWorkingTreeLanding = async ({
  candidateId,
  worktreePath,
}: LandingParams): Promise<boolean> => {
  const key = workingTreeLandingKeyOf({ candidateId });
  const landedOn = await getSetting(tauriDatabase, key);
  if (landedOn === null) {
    return false;
  }
  const status = await readWorktreeStatusNow({ worktreePath, baseBranch: null });
  const head = status?.head ?? landedOn;
  if (head === landedOn) {
    return true;
  }
  await deleteSettingIfUnchanged({ db: tauriDatabase, key, expected: landedOn });
  return false;
};
