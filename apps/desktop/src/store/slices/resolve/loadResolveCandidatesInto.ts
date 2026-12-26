import {
  listResolveCandidateItems,
  listResolveCandidates,
  listResolveCheckRuns,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { readFixNotApplied } from './landing/fixNotApplied';
import { readLandings } from './landing/readLandings';
import { isWorkingTreeLanding } from './landing/workingTreeLanding';
import type { ResolveCandidateWithItems } from './state';
import type { CurrentParams, SessionParams, SetFn } from './types';

type Params = { readonly set: SetFn } & SessionParams & CurrentParams;

export const loadResolveCandidatesInto = async ({
  set,
  sessionId,
  isCurrent = () => true,
}: Params): Promise<void> => {
  const db = tauriDatabase;
  const candidates = await listResolveCandidates({ db, sessionId });
  const landings = await readLandings({ candidates });
  const withItems: ReadonlyArray<ResolveCandidateWithItems> = await Promise.all(
    candidates.map(async (candidate) => {
      const notApplied =
        candidate.state === 'ready' ? await readFixNotApplied({ candidateId: candidate.id }) : null;
      const undo = landings.get(candidate.id);
      const isInWorkingTree =
        candidate.state === 'integrated' &&
        (undo === 'files' ||
          (await isWorkingTreeLanding({
            candidateId: candidate.id,
            worktreePath: candidate.worktreePath,
          })));
      return {
        candidate,
        items: await listResolveCandidateItems({ db, candidateId: candidate.id }),
        ...(notApplied !== null && { isNotApplied: true, notAppliedWhy: notApplied.why }),
        ...(isInWorkingTree && { isInWorkingTree }),
        ...(undo !== undefined && { undo }),
      };
    }),
  );
  const checkRuns = await listResolveCheckRuns({ db, sessionId });
  if (!isCurrent()) {
    return;
  }
  set((state) => ({
    sessionResolveCandidates: { ...state.sessionResolveCandidates, [sessionId]: withItems },
    sessionResolveCheckRuns: { ...state.sessionResolveCheckRuns, [sessionId]: checkRuns },
  }));
};
