import type { SessionId } from '@goodboy/types';
import type { GetFn, SetFn } from '../../../slice-types';
import { materializationSeedFor } from '../materializationSeeds';
import { resolveEnglishGoalSlug } from './resolveEnglishGoalSlug';
import { sessionById } from '../sessionIndex';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

export const resolveSessionEnglishSlug = async ({
  set,
  get,
  sessionId,
  taskIdentifiers = [],
}: Params): Promise<string | null> => {
  const state = get();
  const session =
    sessionById(state.sessions, sessionId) ??
    Object.values(state.archivedSessions)
      .flat()
      .find((candidate) => candidate.id === sessionId);
  const seed = materializationSeedFor({ sessionId });
  if (
    session === undefined ||
    seed?.sessionSlug !== undefined ||
    seed?.existingBranch !== undefined
  ) {
    return null;
  }
  const stored = (state.sessionExternalTasks[sessionId] ?? []).map((task) => task.identifier);
  return resolveEnglishGoalSlug({
    set,
    get,
    sessionId,
    goal: session.goal,
    taskIdentifiers: stored.length > 0 ? stored : taskIdentifiers,
  });
};
