import type { ResolveCandidate } from '@goodboy/types';
import {
  candidateLandings,
  type CandidateLanding,
} from '../../../../features/worktree/candidateLandings';
import { readLandingRecord } from './landingRecord';

type Params = {
  readonly candidates: ReadonlyArray<ResolveCandidate>;
};

type Landed = {
  readonly candidate: ResolveCandidate;
  readonly landedWith: string;
};

const NO_LANDINGS: Readonly<Record<string, CandidateLanding>> = {};

export const readLandings = async ({
  candidates,
}: Params): Promise<ReadonlyMap<string, CandidateLanding>> => {
  const landed: ReadonlyArray<Landed> = await Promise.all(
    candidates
      .filter((candidate) => candidate.state === 'integrated')
      .map(async (candidate) => ({
        candidate,
        landedWith:
          (await readLandingRecord({ candidateId: candidate.id }))?.landedWith ?? candidate.id,
      })),
  );
  const paths = new Set(landed.map(({ candidate }) => candidate.worktreePath));
  const found = new Map<string, CandidateLanding>();
  for (const worktreePath of paths) {
    const here = landed.filter(({ candidate }) => candidate.worktreePath === worktreePath);
    const now = await candidateLandings({
      worktreePath,
      candidateIds: [...new Set(here.map(({ landedWith }) => landedWith))],
    }).catch(() => NO_LANDINGS);
    const byId = new Map(Object.entries(now ?? NO_LANDINGS));
    here.forEach(({ candidate, landedWith }) => {
      const landing = byId.get(landedWith);
      if (landing !== undefined) {
        found.set(candidate.id, landing);
      }
    });
  }
  return found;
};
