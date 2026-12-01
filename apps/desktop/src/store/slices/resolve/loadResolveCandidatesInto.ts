import {
  listResolveCandidateItems,
  listResolveCandidates,
  listResolveCheckRuns,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { isFixNotApplied } from './landing/fixNotApplied';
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
  const withItems: ReadonlyArray<ResolveCandidateWithItems> = await Promise.all(
    candidates.map(async (candidate) => {
      const isNotApplied =
        candidate.state === 'ready' && (await isFixNotApplied({ candidateId: candidate.id }));
      return {
        candidate,
        items: await listResolveCandidateItems({ db, candidateId: candidate.id }),
        ...(isNotApplied && { isNotApplied }),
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
