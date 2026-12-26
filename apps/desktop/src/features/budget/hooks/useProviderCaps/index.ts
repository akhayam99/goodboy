import { useCallback } from 'react';
import type { BudgetRule, ProviderName } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type SaveParams = {
  readonly provider: ProviderName;
  readonly capUsd: number;
  readonly thresholdPct?: number;
};

type RemoveParams = {
  readonly provider: ProviderName;
};

export type ProviderCaps = {
  readonly rules: ReadonlyArray<BudgetRule>;
  readonly saveProviderCap: (params: SaveParams) => Promise<void>;
  readonly removeProviderCap: (params: RemoveParams) => Promise<void>;
};

const DEFAULT_THRESHOLD_PCT = 80;

export const useProviderCaps = (): ProviderCaps => {
  const rules = useAppStore((state) => state.budgetRules);
  const currentWorkspaceId = useAppStore((state) => state.currentWorkspaceId);
  const saveBudgetRule = useAppStore((state) => state.saveBudgetRule);
  const deleteBudgetRule = useAppStore((state) => state.deleteBudgetRule);
  const refreshProviderSpendBreakdown = useAppStore((state) => state.refreshProviderSpendBreakdown);

  const refreshBreakdown = useCallback(async () => {
    if (currentWorkspaceId !== null) {
      await refreshProviderSpendBreakdown(currentWorkspaceId);
    }
  }, [currentWorkspaceId, refreshProviderSpendBreakdown]);

  const saveProviderCap = useCallback(
    async ({ provider, capUsd, thresholdPct }: SaveParams) => {
      const existing = rules.find((rule) => rule.provider === provider) ?? null;
      const next: BudgetRule | Omit<BudgetRule, 'id' | 'createdAt'> =
        existing === null
          ? {
              provider,
              period: 'monthly',
              capUsd,
              alertThresholdPct: thresholdPct ?? DEFAULT_THRESHOLD_PCT,
              extraTokensBudget: null,
            }
          : {
              ...existing,
              capUsd,
              alertThresholdPct: thresholdPct ?? existing.alertThresholdPct,
            };
      await saveBudgetRule(next);
      await refreshBreakdown();
    },
    [refreshBreakdown, rules, saveBudgetRule],
  );

  const removeProviderCap = useCallback(
    async ({ provider }: RemoveParams) => {
      const existing = rules.find((rule) => rule.provider === provider) ?? null;
      if (existing !== null) {
        await deleteBudgetRule(existing.id);
      }
      await refreshBreakdown();
    },
    [deleteBudgetRule, refreshBreakdown, rules],
  );

  return { rules, saveProviderCap, removeProviderCap };
};
