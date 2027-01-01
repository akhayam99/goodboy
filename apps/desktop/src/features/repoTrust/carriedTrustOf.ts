import type { RepoInspection, TrustEntry } from './types';

type Params = {
  readonly entries: ReadonlyArray<TrustEntry>;
  readonly inspections: ReadonlyArray<RepoInspection>;
};

type AnswerParams = {
  readonly entries: ReadonlyArray<TrustEntry>;
  readonly inspection: RepoInspection;
};

const answerBefore = ({ entries, inspection }: AnswerParams): TrustEntry | undefined => {
  const { repoKey, digestBeforeSkills } = inspection;
  const own = entries.filter((entry) => entry.repoKey === repoKey);
  if (digestBeforeSkills !== null) {
    return own.filter((entry) => entry.digest === digestBeforeSkills).at(-1);
  }
  const latest = own.at(-1);
  return latest?.isTrusted === true ? latest : undefined;
};

export const carriedTrustOf = ({ entries, inspections }: Params): ReadonlyArray<TrustEntry> =>
  inspections.reduce<ReadonlyArray<TrustEntry>>((kept, inspection) => {
    const { repoKey, digest, digestBeforeSkills, isOutside } = inspection;
    const isAnswered = kept.some((entry) => entry.repoKey === repoKey && entry.digest === digest);
    if (isOutside || digest === null || digest === digestBeforeSkills || isAnswered) {
      return kept;
    }
    const before = answerBefore({ entries, inspection });
    if (before === undefined) {
      return kept;
    }
    const at = kept.indexOf(before) + 1;
    return [
      ...kept.slice(0, at),
      { repoKey, digest, isTrusted: before.isTrusted },
      ...kept.slice(at),
    ];
  }, entries);
