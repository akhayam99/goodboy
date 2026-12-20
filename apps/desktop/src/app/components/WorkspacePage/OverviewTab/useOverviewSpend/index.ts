import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useWorkspaceSpend } from '../../../../../features/budget/hooks/useWorkspaceSpend';
import { impactWindowStart } from '../../../../../features/impact/lib';
import { useProviderPolicy } from '../../../../../features/providers/hooks/useProviderPolicy';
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
  const policy = useProviderPolicy({ workspaceId });
  return useMemo(() => {
    const rows = spendRowsOf({
      providers: spend.providers,
      turns: spend.turns,
      policyRows: policy.rows,
      nowMs: policy.nowMs,
      sinceMs,
    });
    return { rows, month: monthSpendOf({ rows }) };
  }, [policy.nowMs, policy.rows, sinceMs, spend.providers, spend.turns]);
};
