import type { Tone } from '@goodboy/ui';
import type { ProviderBudgetEntry } from '../../../../features/budget/hooks/useWorkspaceSpend';
import { providerLabel } from '../../../../features/budget/providerLabel';
import type { WorkspaceTurn } from '../../../../features/budget/components/spend/lib';
import { spendFigures } from '../../../../features/budget/spendFigures';

export type ProviderSpendRow = {
  readonly provider: string;
  readonly label: string;
  readonly spentUsd: number;
  readonly limitUsd: number | null;
  readonly pctUsed: number | null;
  readonly ratio: number;
  readonly tone: Tone;
  readonly resetsAtMs: number | null;
  readonly role: string;
};

export type MonthSpend = {
  readonly spentUsd: number;
  readonly limitUsd: number | null;
};

type Params = {
  readonly providers: ReadonlyArray<ProviderBudgetEntry>;
  readonly turns: ReadonlyArray<WorkspaceTurn>;
  readonly defaultProvider: string;
  readonly nowMs: number;
  readonly sinceMs: number | null;
};

type TotalsParams = {
  readonly rows: ReadonlyArray<ProviderSpendRow>;
};

export const DEFAULT_ROLE = 'Default for new work';

export const BACKUP_ROLE = 'Backup only';

export const spendRowsOf = ({
  providers,
  turns,
  defaultProvider,
  nowMs,
  sinceMs,
}: Params): ReadonlyArray<ProviderSpendRow> =>
  providers.map((entry) => {
    const { range, month, limit } = spendFigures({
      records: turns
        .filter((turn) => turn.record.provider === entry.provider)
        .map((turn) => turn.record),
      nowMs,
      sinceMs,
      budget: entry.budget,
    });
    return {
      provider: entry.provider,
      label: providerLabel({ provider: entry.provider }),
      spentUsd: month === null ? range.usd : month.usd,
      limitUsd: limit === null ? null : limit.limitUsd,
      pctUsed: limit === null ? null : limit.pctUsed,
      ratio: limit === null ? 0 : limit.ringFraction,
      tone: limit === null ? 'primary' : limit.tone,
      resetsAtMs: limit === null ? null : limit.resetsAtMs,
      role: entry.provider === defaultProvider ? DEFAULT_ROLE : BACKUP_ROLE,
    };
  });

export const monthSpendOf = ({ rows }: TotalsParams): MonthSpend => {
  const capped = rows.filter((row) => row.limitUsd !== null);
  if (capped.length === 0) {
    return { spentUsd: rows.reduce((sum, row) => sum + row.spentUsd, 0), limitUsd: null };
  }
  return {
    spentUsd: capped.reduce((sum, row) => sum + row.spentUsd, 0),
    limitUsd: capped.reduce((sum, row) => sum + (row.limitUsd ?? 0), 0),
  };
};
