// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type BudgetRule,
  type IsoDateTime,
  type ProviderBudgetStatus,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { spendFigures } from '../../../../features/budget/spendFigures';
import { MODE_COPY } from '../../../../features/permissions/modeCopy';
import { PROVIDER_LIMITS_COPY } from '../../../../features/budget/providerLimitsCopy';
import { DEFAULT_MODE_COPY } from '../../../../features/permissions/defaultModeCopy';
import { SETTINGS_WORKSPACE_ID } from '../../MockScene/scenes/audit/settingsSeed';
import { WorkspacePageScene } from '../../MockScene/scenes/surfaces/workspace-page/WorkspacePageScene';
import { spendRowsOf } from '../OverviewTab/spendRowsOf';

const WAIT = { timeout: 15_000 };

const MONTH_START = Date.parse('2026-12-01T00:00:00.000Z');
const MONTH_END = Date.parse('2026-12-31T23:59:59.999Z');

const ANTHROPIC_STATUS = {
  remainingUsd: 18.28,
  pct: 89.2,
  exceeded: false,
  overThreshold: true,
  spentUsd: 151.72,
  capUsd: 170,
  thresholdPct: 80,
  windowStartMs: MONTH_START,
  windowEndMs: MONTH_END,
} satisfies ProviderBudgetStatus;

const ANTHROPIC_RULE: BudgetRule = {
  id: 'rule-anthropic',
  provider: 'anthropic',
  period: 'monthly',
  capUsd: 170,
  alertThresholdPct: 80,
  extraTokensBudget: null,
  createdAt: brandId<IsoDateTime>({ value: '2026-12-01T00:00:00.000Z' }),
};

let useAppStore: StoryStore;

const saveBudgetRule = vi.fn(async (): Promise<void> => undefined);
const deleteBudgetRule = vi.fn(async (): Promise<void> => undefined);

const seedSpend = (): void =>
  useAppStore.setState({
    providerSpendBreakdown: [
      { provider: 'anthropic', spentUsd: 151.72 },
      { provider: 'codex', spentUsd: 4 },
    ],
    providerBudgetStatus: { anthropic: ANTHROPIC_STATUS },
    budgetRules: [ANTHROPIC_RULE],
    budgetAlerts: [],
    loadBudgetRules: async () => undefined,
    loadBudgetAlerts: async () => undefined,
    loadSessionTelemetry: async () => undefined,
    loadSessionBudget: async () => undefined,
    refreshProviderSpendBreakdown: async () => undefined,
    saveBudgetRule,
    deleteBudgetRule,
  });

const open = ({ section }: { readonly section: string }) =>
  render(<WorkspacePageScene tab="rules" section={section} seed={seedSpend} />);

const modeOf = () =>
  useAppStore.getState().workspaces.find((workspace) => workspace.id === SETTINGS_WORKSPACE_ID)
    ?.defaultPermissionMode;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  saveBudgetRule.mockClear();
  deleteBudgetRule.mockClear();
  stubStoryInvoke({
    permission_rule_list: [],
    permission_audit_list: [],
    folder_git_probe: null,
  });
});

afterEach(cleanup);

describe('Default for new sessions, in Rules and Permissions', () => {
  it('shows the mode the workspace starts a session with, and saves another one', async () => {
    open({ section: 'permissions' });

    const band = within(await screen.findByRole('region', { name: DEFAULT_MODE_COPY.band }, WAIT));
    const tabs = band.getByRole('tablist', { name: DEFAULT_MODE_COPY.label });
    expect(
      within(tabs)
        .getByRole('tab', { name: MODE_COPY.bypassPermissions.label })
        .getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.click(within(tabs).getByRole('tab', { name: MODE_COPY.plan.label }));

    await waitFor(() => expect(modeOf()).toBe('plan'));
    expect(
      within(tabs).getByRole('tab', { name: MODE_COPY.plan.label }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('offers a second row nowhere else in the Rules tab', async () => {
    open({ section: 'permissions' });

    await screen.findByRole('region', { name: DEFAULT_MODE_COPY.band }, WAIT);
    expect(screen.getAllByText(DEFAULT_MODE_COPY.label)).toHaveLength(1);
  });
});

describe('Each provider, per month, in Rules and Spend', () => {
  it('shows the limit Impact and the Overview show, from the same figures', async () => {
    open({ section: 'spending' });

    const band = within(
      await screen.findByRole('region', { name: PROVIDER_LIMITS_COPY.band }, WAIT),
    );
    const input = band.getByLabelText<HTMLInputElement>('Monthly limit in dollars for Claude');
    const providers = useAppStore.getState().providerSpendBreakdown.map((entry) => ({
      ...entry,
      budget: useAppStore.getState().providerBudgetStatus[entry.provider] ?? null,
    }));
    const [overviewRow] = spendRowsOf({
      providers,
      turns: [],
      defaultProvider: 'anthropic',
      nowMs: Date.parse('2026-12-19T10:00:00.000Z'),
      sinceMs: null,
    });
    const impact = spendFigures({
      records: [],
      nowMs: Date.parse('2026-12-19T10:00:00.000Z'),
      sinceMs: null,
      budget: ANTHROPIC_STATUS,
    });

    expect(Number(input.value)).toBe(impact.limit?.limitUsd);
    expect(Number(input.value)).toBe(overviewRow?.limitUsd);
    expect(band.getByLabelText<HTMLInputElement>('Monthly limit in dollars for Codex').value).toBe(
      '',
    );
  });

  it('saves a limit for one provider and removes it when the field is cleared', async () => {
    open({ section: 'spending' });
    const band = within(
      await screen.findByRole('region', { name: PROVIDER_LIMITS_COPY.band }, WAIT),
    );

    const codex = band.getByLabelText('Monthly limit in dollars for Codex');
    fireEvent.focus(codex);
    fireEvent.change(codex, { target: { value: '60' } });
    fireEvent.submit(band.getByRole('form', { name: 'Monthly limit for Codex' }));
    await waitFor(() =>
      expect(saveBudgetRule).toHaveBeenCalledWith(
        expect.objectContaining({ provider: 'codex', period: 'monthly', capUsd: 60 }),
      ),
    );

    const claude = band.getByLabelText('Monthly limit in dollars for Claude');
    fireEvent.focus(claude);
    fireEvent.change(claude, { target: { value: '' } });
    fireEvent.submit(band.getByRole('form', { name: 'Monthly limit for Claude' }));
    await waitFor(() => expect(deleteBudgetRule).toHaveBeenCalledWith(ANTHROPIC_RULE.id));
  });

  it('keeps the old limit and says why when the save fails', async () => {
    saveBudgetRule.mockRejectedValueOnce(new Error('disk full'));
    open({ section: 'spending' });
    const band = within(
      await screen.findByRole('region', { name: PROVIDER_LIMITS_COPY.band }, WAIT),
    );

    const claude = band.getByLabelText<HTMLInputElement>('Monthly limit in dollars for Claude');
    fireEvent.focus(claude);
    fireEvent.change(claude, { target: { value: '300' } });
    fireEvent.submit(band.getByRole('form', { name: 'Monthly limit for Claude' }));

    expect((await band.findByRole('alert', undefined, WAIT)).textContent).toContain('disk full');
    fireEvent.blur(claude);
    await waitFor(() => expect(claude.value).toBe('170'));
  });
});
