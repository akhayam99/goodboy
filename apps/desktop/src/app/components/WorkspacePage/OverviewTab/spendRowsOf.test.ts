// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ProviderBudgetStatus } from '@goodboy/types';
import type { ProviderBudgetEntry } from '../../../../features/budget/hooks/useWorkspaceSpend';
import { spendFigures } from '../../../../features/budget/spendFigures';
import { policyRows } from '../../../../features/providers/policy/policyRows';
import { policyRowStatus } from '../../../../features/providers/policy/policyRowStatus';
import { monthSpendOf, spendRowsOf } from './spendRowsOf';

const rowsOfPolicy = (policy: Parameters<typeof policyRows>[0]['policy']) =>
  policyRows({
    policy,
    defaultProvider: 'anthropic',
    connected: ['anthropic', 'codex', 'cursor'],
    limits: {},
    nowMs: NOW,
  });

const NOW = Date.parse('2026-12-19T10:00:00.000Z');
const MONTH_END = Date.parse('2026-12-31T23:59:59.999Z');

const statusOf = ({ spent, cap }: { readonly spent: number; readonly cap: number }) =>
  ({
    remainingUsd: cap - spent,
    pct: (spent / cap) * 100,
    exceeded: false,
    overThreshold: false,
    spentUsd: spent,
    capUsd: cap,
    thresholdPct: 80,
    windowStartMs: Date.parse('2026-12-01T00:00:00.000Z'),
    windowEndMs: MONTH_END,
  }) satisfies ProviderBudgetStatus;

type EntryParams = {
  readonly provider: ProviderBudgetEntry['provider'];
  readonly budget: ProviderBudgetStatus | null;
};

const entryOf = ({ provider, budget }: EntryParams): ProviderBudgetEntry => ({
  provider,
  spentUsd: 0,
  budget,
});

describe('spendRowsOf', () => {
  it('takes spent, limit and percent from the same figures Impact reads', () => {
    const budget = statusOf({ spent: 151.72, cap: 170 });
    const [row] = spendRowsOf({
      providers: [entryOf({ provider: 'anthropic', budget })],
      turns: [],
      policyRows: rowsOfPolicy(null),
      nowMs: NOW,
      sinceMs: null,
    });
    const figures = spendFigures({ records: [], nowMs: NOW, sinceMs: null, budget });
    expect(row?.spentUsd).toBe(figures.month?.usd);
    expect(row?.limitUsd).toBe(figures.limit?.limitUsd);
    expect(row?.pctUsed).toBe(figures.limit?.pctUsed);
    expect(row?.resetsAtMs).toBe(figures.limit?.resetsAtMs);
  });

  it('reads each role from the same status text the Models tab shows', () => {
    const policy = [
      { id: 'codex', state: 'on' },
      { id: 'anthropic', state: 'on' },
      { id: 'cursor', state: 'backup' },
    ] as const;
    const modelRows = rowsOfPolicy(policy);
    const rows = spendRowsOf({
      providers: [
        entryOf({ provider: 'anthropic', budget: null }),
        entryOf({ provider: 'codex', budget: null }),
        entryOf({ provider: 'cursor', budget: null }),
      ],
      turns: [],
      policyRows: modelRows,
      nowMs: NOW,
      sinceMs: null,
    });
    expect(rows.map((row) => row.role)).toEqual([
      'Second',
      'Default for new work',
      'Takes over when none of your On providers can run the work',
    ]);
    expect(rows[1]?.role).toBe(
      policyRowStatus({ row: modelRows[0]!, rows: modelRows, nowMs: NOW }).text,
    );
  });

  it('does not call an Off default the default for new work', () => {
    const [row] = spendRowsOf({
      providers: [entryOf({ provider: 'anthropic', budget: null })],
      turns: [],
      policyRows: rowsOfPolicy([
        { id: 'anthropic', state: 'off' },
        { id: 'codex', state: 'on' },
      ]),
      nowMs: NOW,
      sinceMs: null,
    });
    expect(row?.role).toBe('Never used');
  });

  it('has no role for a provider the policy does not list', () => {
    const [row] = spendRowsOf({
      providers: [entryOf({ provider: 'gemini', budget: null })],
      turns: [],
      policyRows: rowsOfPolicy(null),
      nowMs: NOW,
      sinceMs: null,
    });
    expect(row?.role).toBeNull();
  });

  it('shows no limit for a provider without one', () => {
    const [row] = spendRowsOf({
      providers: [entryOf({ provider: 'codex', budget: null })],
      turns: [],
      policyRows: rowsOfPolicy(null),
      nowMs: NOW,
      sinceMs: null,
    });
    expect(row?.limitUsd).toBeNull();
    expect(row?.pctUsed).toBeNull();
    expect(row?.resetsAtMs).toBeNull();
  });
});

describe('monthSpendOf', () => {
  it('adds the spent and the limits of the providers that have a limit', () => {
    const rows = spendRowsOf({
      providers: [
        entryOf({ provider: 'anthropic', budget: statusOf({ spent: 151.72, cap: 170 }) }),
        entryOf({ provider: 'codex', budget: statusOf({ spent: 38.4, cap: 60 }) }),
        entryOf({ provider: 'cursor', budget: null }),
      ],
      turns: [],
      policyRows: rowsOfPolicy(null),
      nowMs: NOW,
      sinceMs: null,
    });
    const total = monthSpendOf({ rows });
    expect(total.limitUsd).toBe(230);
    expect(total.spentUsd).toBeCloseTo(190.12, 2);
  });

  it('has no limit when no provider has one', () => {
    const rows = spendRowsOf({
      providers: [entryOf({ provider: 'codex', budget: null })],
      turns: [],
      policyRows: rowsOfPolicy(null),
      nowMs: NOW,
      sinceMs: null,
    });
    expect(monthSpendOf({ rows }).limitUsd).toBeNull();
  });
});
