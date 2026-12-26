import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SessionId } from '@goodboy/types';
import type { GetFn, SetFn } from './types';

export const bulkDeleteTask = (set: SetFn, get: GetFn) => {
  return async (ids: ReadonlyArray<SessionId>) => {
    const failures: SessionId[] = [];
    let firstError: unknown = null;
    for (const id of ids) {
      try {
        await get().deleteTask(id);
      } catch (error) {
        failures.push(id);
        firstError = firstError ?? error;
      }
    }
    if (failures.length === 0) {
      return;
    }
    const onlyFailed = failures.length === 1 ? failures[0] : undefined;
    void get().reportError({
      recovery: CHECK_STATE,
      severity: 'warning',
      title: `Couldn't delete ${failures.length} of ${ids.length} sessions`,
      error: firstError,
      ...(onlyFailed !== undefined && { sessionId: onlyFailed }),
    });
  };
};
