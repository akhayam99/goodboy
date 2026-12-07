import type { BudgetAlert, SessionBudget, SessionId } from '@goodboy/types';
import type { GetFn } from './types';

type Params = {
  readonly alerts: ReadonlyArray<BudgetAlert>;
  readonly budgets: Readonly<Record<SessionId, SessionBudget>>;
  readonly sessionId: SessionId;
};

const NO_BUDGETS: Readonly<Record<SessionId, SessionBudget>> = {};

const sessionBudgetBlock = ({ alerts, budgets, sessionId }: Params): BudgetAlert | null => {
  if (budgets[sessionId]?.onExceed === 'warn') {
    return null;
  }
  return (
    alerts.find(
      (alert) =>
        alert.dismissedAt === undefined &&
        alert.kind === 'session-exceeded' &&
        alert.sessionId === sessionId,
    ) ?? null
  );
};

type EnsureParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const sessionBudgetBlockAfterLoad = async ({
  get,
  sessionId,
}: EnsureParams): Promise<BudgetAlert | null> => {
  const before = get();
  const budgets = before.sessionBudgets ?? NO_BUDGETS;
  const pending = sessionBudgetBlock({ alerts: before.budgetAlerts ?? [], budgets, sessionId });
  if (pending === null || budgets[sessionId] !== undefined) {
    return pending;
  }
  await get()
    .loadSessionBudget(sessionId)
    .catch(() => undefined);
  const after = get();
  return sessionBudgetBlock({
    alerts: after.budgetAlerts ?? [],
    budgets: after.sessionBudgets ?? NO_BUDGETS,
    sessionId,
  });
};
