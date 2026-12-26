import { deleteSetting, getSetting, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../../../shared/lib/db';

type CandidateParams = {
  readonly candidateId: string;
};

export type LandingRecord = {
  readonly landedWith: string;
  readonly commitShas: Readonly<Record<string, ReadonlyArray<string>>>;
};

type SaveParams = CandidateParams & {
  readonly record: LandingRecord;
};

type RawParams = {
  readonly raw: string;
};

const settingKeyOf = ({ candidateId }: CandidateParams): string =>
  `resolve.landing_record.${candidateId}`;

const parse = ({ raw }: RawParams): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

type ShasParams = {
  readonly value: unknown;
};

const shasOf = ({ value }: ShasParams): ReadonlyArray<string> =>
  Array.isArray(value) ? value.filter((sha): sha is string => typeof sha === 'string') : [];

const recordOf = ({ raw }: RawParams): LandingRecord | null => {
  const value = parse({ raw });
  if (typeof value !== 'object' || value === null || !('landedWith' in value)) {
    return null;
  }
  const { landedWith } = value;
  const shas = 'commitShas' in value ? value.commitShas : null;
  return typeof landedWith !== 'string'
    ? null
    : {
        landedWith,
        commitShas:
          typeof shas !== 'object' || shas === null
            ? {}
            : Object.fromEntries(
                Object.entries(shas).map(([threadId, list]) => [threadId, shasOf({ value: list })]),
              ),
      };
};

export const saveLandingRecord = async ({ candidateId, record }: SaveParams): Promise<void> => {
  await setSetting(tauriDatabase, settingKeyOf({ candidateId }), JSON.stringify(record));
};

export const clearLandingRecord = async ({ candidateId }: CandidateParams): Promise<void> => {
  await deleteSetting(tauriDatabase, settingKeyOf({ candidateId }));
};

export const readLandingRecord = async ({
  candidateId,
}: CandidateParams): Promise<LandingRecord | null> => {
  const raw = await getSetting(tauriDatabase, settingKeyOf({ candidateId }));
  return raw === null ? null : recordOf({ raw });
};
