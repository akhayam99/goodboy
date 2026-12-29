import { NAMES } from '../../../../shared/utils/names';
import { useMemo, type ReactNode } from 'react';
import {
  ErrorStrip,
  formatUsd,
  formatUsdPrecise,
  ICON_SIZE,
  StatCardsSkeleton,
  PaneShell,
  StatCard,
  StudioWidget,
  Tooltip,
} from '@goodboy/ui';
import type { BudgetRule, ProviderName, SessionId } from '@goodboy/types';
import type { QueryResult } from '../../../../shared/types/queryResult';
import { formatDayMonth } from '../../../../shared/utils/time/formatDayMonth';
import { failedReadsOf } from '../../../../shared/utils/failedReadsOf';
import { ProviderIcon } from '../../../providers/components/ProviderIcon';
import type { ProviderBudgetEntry } from '../../hooks/useWorkspaceSpend';
import { spendFigures } from '../../spendFigures';
import { CapEditor, type SaveLimitParams } from './CapEditor';
import { CostRing } from './CostRing';
import { CoverageNotice } from '../../../../shared/components/CoverageNotice';
import { HistoryStartNote } from '../../../../shared/components/HistoryStartNote';
import { ModelTable } from './ModelTable';
import { useStudioBack } from '../../../../shared/hooks/useStudioBack';
import { TurnsTable } from './TurnsTable';
import { providerLabel } from '../../providerLabel';
import { buildModelBreakdown, coverageTurnCounts, type WorkspaceTurn } from './lib';

const RING_SIZE = 96;

type Props = {
  readonly onBack: () => void;
  readonly windowPicker: ReactNode;
  readonly historyStartMs: number | null;
  readonly rangeLabel: string;
  readonly provider: ProviderName;
  readonly entry: ProviderBudgetEntry | null;
  readonly turns: ReadonlyArray<WorkspaceTurn>;
  readonly rule: BudgetRule | null;
  readonly rulesResult: QueryResult<void>;
  readonly telemetryResult: QueryResult<void>;
  readonly isLoading: boolean;
  readonly onSaveLimit: (params: SaveLimitParams) => Promise<void>;
  readonly onRemoveLimit: () => Promise<void>;
  readonly onRetryRules: () => void;
  readonly onRetryTelemetry: () => void;
  readonly onOpenSession: (sessionId: SessionId) => void;
};

export const ProviderPanel = ({
  onBack,
  windowPicker,
  historyStartMs,
  rangeLabel,
  provider,
  entry,
  turns,
  rule,
  rulesResult,
  telemetryResult,
  isLoading,
  onSaveLimit,
  onRemoveLimit,
  onRetryRules,
  onRetryTelemetry,
  onOpenSession,
}: Props) => {
  const back = useStudioBack({ word: NAMES.spend, onBack });
  const budget = entry?.budget ?? null;
  const name = providerLabel({ provider });

  const filtered = useMemo(
    () => turns.filter((t) => t.record.provider === provider),
    [turns, provider],
  );
  const models = useMemo(() => buildModelBreakdown(filtered.map((t) => t.record)), [filtered]);
  const coverage = useMemo(() => coverageTurnCounts(models), [models]);
  const figures = useMemo(
    () =>
      spendFigures({
        records: filtered.map((turn) => turn.record),
        nowMs: Date.now(),
        sinceMs: null,
        budget,
      }),
    [budget, filtered],
  );
  const rangeText = rangeLabel.toLowerCase();
  const failed = failedReadsOf({
    reads: [
      { label: 'limits', error: rulesResult.error },
      { label: 'session telemetry', error: telemetryResult.error },
    ],
  });
  const retryFailed = () => {
    if (rulesResult.error !== null) {
      onRetryRules();
    }
    if (telemetryResult.error !== null) {
      onRetryTelemetry();
    }
  };

  return (
    <PaneShell
      scroll="body"
      back={back}
      title={
        <span className="flex min-w-0 items-center gap-tight">
          <ProviderIcon provider={provider} size={ICON_SIZE.control} />
          <span className="min-w-0 truncate">{name}</span>
        </span>
      }
      meta={`${formatUsd(figures.range.usd)} spent, ${rangeText}`}
    >
      <div className="flex min-w-0">{windowPicker}</div>
      <HistoryStartNote startMs={historyStartMs} kept="spend" />
      <ErrorStrip labels={failed.labels} error={failed.error} onRetry={retryFailed} />
      {isLoading && <StatCardsSkeleton label="Loading budget data" />}
      {figures.limit !== null && figures.month !== null ? (
        <StudioWidget
          label={`${name} this month`}
          hint="Counted across all workspaces."
          presentation="section"
          action={
            <span className="text-meta text-faint-foreground">
              {`Resets ${formatDayMonth({ at: figures.limit.resetsAtMs })}`}
            </span>
          }
        >
          <div className="flex items-center gap-4">
            <CostRing
              pct={figures.limit.ringFraction}
              centerLabel={`${figures.limit.pctUsed}%`}
              subLabel="of the limit"
              size={RING_SIZE}
              tone={figures.limit.tone}
            />
            <div className="grid min-w-0 flex-1 grid-cols-3 gap-default">
              <Tooltip content={formatUsdPrecise(figures.month.usd)}>
                <div>
                  <StatCard
                    label="Spent this month"
                    value={formatUsd(figures.month.usd)}
                    valueSize="lg"
                  />
                </div>
              </Tooltip>
              <StatCard
                label={NAMES.spendCap}
                value={formatUsd(figures.limit.limitUsd)}
                valueSize="lg"
              />
              <StatCard label="Left" value={formatUsd(figures.limit.leftUsd)} valueSize="lg" />
            </div>
          </div>
        </StudioWidget>
      ) : (
        <StudioWidget label={`${name}, ${rangeText}`} presentation="section">
          <div className="grid grid-cols-3 gap-default">
            <Tooltip content={formatUsdPrecise(figures.range.usd)}>
              <div>
                <StatCard label="Spent" value={formatUsd(figures.range.usd)} valueSize="lg" />
              </div>
            </Tooltip>
            <StatCard label="Turns" value={String(filtered.length)} valueSize="lg" />
            <StatCard label="Models" value={String(models.length)} valueSize="lg" />
          </div>
        </StudioWidget>
      )}

      <CoverageNotice counts={coverage} />

      <CapEditor
        key={provider}
        label="Monthly limit"
        hint="At that share you get a warning, then another provider is tried."
        currentCapUsd={rule?.capUsd ?? null}
        currentThresholdPct={rule?.alertThresholdPct ?? null}
        onSave={onSaveLimit}
        onRemove={onRemoveLimit}
      />

      <StudioWidget label="By model" presentation="section" isTable>
        <ModelTable entries={models} />
      </StudioWidget>

      <TurnsTable turns={filtered} showSession onOpenSession={onOpenSession} />
    </PaneShell>
  );
};
