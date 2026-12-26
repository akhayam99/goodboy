// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../store/storyHarness';
import { providerBudgetStatusFor } from '../testing/providerBudgetFixture';
import { MonthlyLimit } from './index';

const RULE = {
  id: 'rule-codex',
  provider: 'codex',
  period: 'monthly',
  capUsd: 170,
  alertThresholdPct: 80,
  extraTokensBudget: null,
  createdAt: '2026-12-01T00:00:00.000Z',
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the monthly limit of an agent', () => {
  it('saves over the limit it read, never next to it', async () => {
    stubStoryInvoke({
      budget_rule_list: [RULE],
      budget_rule_upsert: null,
      check_provider_budget: providerBudgetStatusFor({ spentUsd: 105.4, capUsd: 200 }),
      budget_alerts_list: [],
    });
    render(<MonthlyLimit providerId="codex" />);

    const field = await screen.findByRole('textbox', { name: 'Monthly limit' });
    expect(screen.getByDisplayValue('170')).toBe(field);
    fireEvent.change(field, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save limit' }));

    await waitFor(() =>
      expect(
        storySpies.tauriInvoke.mock.calls.find(([command]) => command === 'budget_rule_upsert'),
      ).toMatchObject([
        'budget_rule_upsert',
        { rule: { id: 'rule-codex', capUsd: 200, alertThresholdPct: 80 } },
      ]),
    );
  });

  it('shows no field while the limit can not be read, and reads it again on Retry', async () => {
    const answers = [Promise.reject(new Error('database is locked')), Promise.resolve([RULE])];
    stubStoryInvoke({ budget_rule_list: () => answers.shift() });
    render(<MonthlyLimit providerId="codex" />);

    const retry = await screen.findByRole('button', { name: 'Retry' });
    expect(screen.queryByRole('textbox', { name: 'Monthly limit' })).toBeNull();
    fireEvent.click(retry);

    await screen.findByDisplayValue('170');
  });
});
