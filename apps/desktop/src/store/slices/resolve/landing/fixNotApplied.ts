import { deleteSetting, getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';

export type NotAppliedWhy = 'moved' | 'changed';

type CandidateParams = {
  readonly candidateId: string;
};

type MarkParams = CandidateParams & {
  readonly why: NotAppliedWhy;
};

export type FixNotApplied = {
  readonly markedAt: number;
  readonly why: NotAppliedWhy;
};

const settingKeyOf = ({ candidateId }: CandidateParams): string =>
  `resolve.fix_not_applied.${candidateId}`;

export const markFixNotApplied = async ({ candidateId, why }: MarkParams): Promise<void> => {
  await setSetting(tauriDatabase, settingKeyOf({ candidateId }), `${why}:${Date.now()}`);
};

export const clearFixNotApplied = async ({ candidateId }: CandidateParams): Promise<void> => {
  await deleteSetting(tauriDatabase, settingKeyOf({ candidateId }));
};

export const readFixNotApplied = async ({
  candidateId,
}: CandidateParams): Promise<FixNotApplied | null> => {
  const raw = await getSetting(tauriDatabase, settingKeyOf({ candidateId }));
  if (raw === null) {
    return null;
  }
  const [why, stamp = ''] = raw.split(':');
  const markedAt = Number(stamp);
  return {
    markedAt: Number.isFinite(markedAt) ? markedAt : 0,
    why: why === 'changed' ? 'changed' : 'moved',
  };
};

export const isFixNotApplied = async ({ candidateId }: CandidateParams): Promise<boolean> =>
  (await readFixNotApplied({ candidateId })) !== null;
