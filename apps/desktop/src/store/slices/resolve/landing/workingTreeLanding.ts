import { getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';

type CandidateParams = {
  readonly candidateId: string;
};

const settingKeyOf = ({ candidateId }: CandidateParams): string =>
  `resolve.working_tree_landing.${candidateId}`;

export const markWorkingTreeLanding = async ({ candidateId }: CandidateParams): Promise<void> => {
  await setSetting(tauriDatabase, settingKeyOf({ candidateId }), String(Date.now()));
};

export const isWorkingTreeLanding = async ({ candidateId }: CandidateParams): Promise<boolean> =>
  (await getSetting(tauriDatabase, settingKeyOf({ candidateId }))) !== null;
