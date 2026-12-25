import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SessionBudgetOnExceed, SessionId } from '@goodboy/types';
import { invokeSessionBudgetSet } from '../../../features/budget/budget';
import { currentAutoDrivePort } from '../../../features/auto/autoDrivePort';
import { pausingSessionCapOf } from '../../../features/budget/pausingSessionCapOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { lowerAutoLimitsToSession } from '../../runtime/auto/lowerAutoLimitsToSession';
import type { GetFn, SetFn } from '../../slice-types';
import { loadBudgetAlerts } from './loadBudgetAlerts';

type FailureParams = {
  readonly error: unknown;
  readonly title?: string;
};

const ALERTS_FAILED = "The session limit is set, but its alert wasn't read again";

const LOWER_FAILED = 'The session limit is set, but a running Auto kept its larger limit';

export const setSessionBudget = (set: SetFn, get: GetFn) => {
  return async (
    sessionId: SessionId,
    softCapUsd: number,
    onExceed: SessionBudgetOnExceed = 'pause',
  ) => {
    const budget = await invokeSessionBudgetSet(sessionId, softCapUsd, onExceed);
    set((state) => ({
      sessionBudgets: { ...state.sessionBudgets, [sessionId]: budget },
    }));
    const reportError = ({ error, title = LOWER_FAILED }: FailureParams) => {
      void get().reportError({ recovery: CHECK_STATE, title, error, sessionId });
    };
    try {
      await loadBudgetAlerts(set)();
    } catch (error) {
      reportError({ error, title: ALERTS_FAILED });
    }
    const capUsd = pausingSessionCapOf({ budget });
    if (capUsd === null) {
      return;
    }
    try {
      const lowered = await lowerAutoLimitsToSession({
        db: tauriDatabase,
        sessionId,
        capUsd,
        nowMs: Date.now(),
        drive: currentAutoDrivePort(),
        onDriveError: reportError,
      });
      if (lowered.length > 0) {
        await get().loadAutoTrees({ sessionId });
      }
    } catch (error) {
      reportError({ error });
    }
  };
};
