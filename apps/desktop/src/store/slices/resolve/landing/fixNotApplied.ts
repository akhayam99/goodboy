import { deleteSetting, getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';

type CandidateParams = {
  readonly candidateId: string;
};

const settingKeyOf = ({ candidateId }: CandidateParams): string =>
  `resolve.fix_not_applied.${candidateId}`;

export const markFixNotApplied = async ({ candidateId }: CandidateParams): Promise<void> => {
  await setSetting(
    tauriDatabase,
    settingKeyOf({ candidateId }),
    JSON.stringify({ markedAt: Date.now() }),
  );
};

export const clearFixNotApplied = async ({ candidateId }: CandidateParams): Promise<void> => {
  await deleteSetting(tauriDatabase, settingKeyOf({ candidateId }));
};

export const isFixNotApplied = async ({ candidateId }: CandidateParams): Promise<boolean> =>
  (await getSetting(tauriDatabase, settingKeyOf({ candidateId }))) !== null;
