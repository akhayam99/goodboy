import { useMemo } from 'react';
import { DEFAULT_SESSION_PROVIDER_PREFERENCE } from '@goodboy/core/providers';
import type { WorkspaceId } from '@goodboy/types';
import { useWorkspaceSpend } from '../../../../../features/budget/hooks/useWorkspaceSpend';
import { impactWindowStart } from '../../../../../features/impact/lib';
import { useAppStore } from '../../../../../store';
import { monthSpendOf, spendRowsOf, type MonthSpend, type ProviderSpendRow } from '../spendRowsOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type OverviewSpend = {
  readonly rows: ReadonlyArray<ProviderSpendRow>;
  readonly month: MonthSpend;
};

export const useOverviewSpend = ({ workspaceId }: Params): OverviewSpend => {
  const sinceMs = useMemo(() => impactWindowStart({ windowId: 'last30', nowMs: Date.now() }), []);
  const spend = useWorkspaceSpend({ sinceMs });
  const savedDefault = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.defaultProviderId ?? null,
  );
  const defaultProvider = savedDefault ?? DEFAULT_SESSION_PROVIDER_PREFERENCE.defaultProvider;
  return useMemo(() => {
    const rows = spendRowsOf({
      providers: spend.providers,
      turns: spend.turns,
      defaultProvider,
      nowMs: Date.now(),
      sinceMs,
    });
    return { rows, month: monthSpendOf({ rows }) };
  }, [defaultProvider, sinceMs, spend.providers, spend.turns]);
};
