// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { BudgetAlert, IsoDateTime, SessionId } from '@goodboy/types';
import { sessionBudgetBlockAfterLoad } from './budgetBlock';

const SESSION_ID = 'ses-1' as SessionId;
const AT: IsoDateTime = JSON.parse('"2026-01-01T00:00:00.000Z"');

const budgetAlert = (overrides: Partial<BudgetAlert>): BudgetAlert => ({
  id: 'alert-1',
  kind: 'session-exceeded',
  currentUsd: 10,
  capUsd: 5,
  createdAt: AT,
  ...overrides,
});

const WARN_BUDGET = {
  sessionId: SESSION_ID,
  softCapUsd: 5,
  onExceed: 'warn',
  warnRatio: 0.8,
} as const;

type StateParams = {
  readonly alerts: ReadonlyArray<BudgetAlert>;
  readonly budgets?: Record<string, unknown>;
};

const stateOf = ({ alerts, budgets = {} }: StateParams): Record<string, unknown> => ({
  budgetAlerts: alerts,
  sessionBudgets: budgets,
  loadSessionBudget: vi.fn(async () => undefined),
});

const blockOf = (state: Record<string, unknown>) =>
  sessionBudgetBlockAfterLoad({ get: (() => state) as never, sessionId: SESSION_ID });

describe('sessionBudgetBlockAfterLoad', () => {
  it('stops the session when its own cap is exceeded', async () => {
    const alert = budgetAlert({ sessionId: SESSION_ID });

    expect(await blockOf(stateOf({ alerts: [alert] }))).toEqual(alert);
  });

  it('leaves the session running when one provider is over its own cap', async () => {
    const alerts = [budgetAlert({ kind: 'provider-exceeded', provider: 'openai' })];

    expect(await blockOf(stateOf({ alerts }))).toBeNull();
  });

  it('keeps the session running when its limit only warns', async () => {
    const state = stateOf({
      alerts: [budgetAlert({ sessionId: SESSION_ID })],
      budgets: { [SESSION_ID]: WARN_BUDGET },
    });

    expect(await blockOf(state)).toBeNull();
  });

  it('reads the limit mode before it decides, when it was never loaded', async () => {
    const state = stateOf({ alerts: [budgetAlert({ sessionId: SESSION_ID })] });
    state['loadSessionBudget'] = vi.fn(async () => {
      state['sessionBudgets'] = { [SESSION_ID]: WARN_BUDGET };
    });

    expect(await blockOf(state)).toBeNull();
    expect(state['loadSessionBudget']).toHaveBeenCalledWith(SESSION_ID);
  });

  it('ignores another session exceeded cap', async () => {
    const alerts = [budgetAlert({ sessionId: 'ses-2' as SessionId })];

    expect(await blockOf(stateOf({ alerts }))).toBeNull();
  });
});
