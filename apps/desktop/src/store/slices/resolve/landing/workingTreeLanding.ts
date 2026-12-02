import { deleteSettingIfUnchanged, getSetting, setSetting } from '@goodboy/db';
import { worktreeStatus } from '../../../../features/worktree/worktree';
import { tauriDatabase } from '../../../../shared/lib/db';

type CandidateParams = {
  readonly candidateId: string;
};

type LandingParams = CandidateParams & {
  readonly worktreePath: string;
};

type MarkParams = LandingParams & {
  readonly expectedHead: string;
};

const settingKeyOf = ({ candidateId }: CandidateParams): string =>
  `resolve.working_tree_landing.${candidateId}`;

export const markWorkingTreeLanding = async ({
  candidateId,
  worktreePath,
  expectedHead,
}: MarkParams): Promise<void> => {
  const head = await worktreeStatus({ worktreePath }).then(
    (status) => status.head ?? expectedHead,
    () => expectedHead,
  );
  await setSetting(tauriDatabase, settingKeyOf({ candidateId }), head);
};

export const isWorkingTreeLanding = async ({
  candidateId,
  worktreePath,
}: LandingParams): Promise<boolean> => {
  const key = settingKeyOf({ candidateId });
  const landedOn = await getSetting(tauriDatabase, key);
  if (landedOn === null) {
    return false;
  }
  const head = await worktreeStatus({ worktreePath }).then(
    (status) => status.head ?? landedOn,
    () => landedOn,
  );
  if (head === landedOn) {
    return true;
  }
  await deleteSettingIfUnchanged({ db: tauriDatabase, key, expected: landedOn });
  return false;
};
