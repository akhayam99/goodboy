import type { Session } from '@goodboy/types';
import type { GetFn, SetFn } from '../../../slice-types';
import { resolveEnglishGoalSlug } from './resolveEnglishGoalSlug';
import { resolveSessionEnglishSlug } from './resolveSessionEnglishSlug';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly session: Session;
  readonly taskIdentifier?: string;
  readonly taskTitle?: string;
};

export const resolveForkEnglishSlug = async ({
  set,
  get,
  session,
  taskIdentifier,
  taskTitle,
}: Params): Promise<void> => {
  if (taskIdentifier !== undefined && taskIdentifier.trim() !== '') {
    await resolveEnglishGoalSlug({
      set,
      get,
      sessionId: session.id,
      goal: taskTitle ?? session.goal,
      taskIdentifiers: [taskIdentifier],
    });
    return;
  }
  const hasBranch = (get().sessionProjectMounts[session.id] ?? []).some(
    (mount) => mount.branch !== '',
  );
  if (hasBranch) {
    return;
  }
  await resolveSessionEnglishSlug({ set, get, sessionId: session.id });
};
