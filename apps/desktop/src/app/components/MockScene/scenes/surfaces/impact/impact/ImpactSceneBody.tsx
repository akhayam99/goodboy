import { useMemo } from 'react';
import { SegmentedTabs } from '@goodboy/ui';
import type { ProviderName } from '@goodboy/types';
import { ProviderPanel } from '../../../../../../../features/budget/components/spend/ProviderPanel';
import { useWorkspaceSpend } from '../../../../../../../features/budget/hooks/useWorkspaceSpend';
import { spendFigures } from '../../../../../../../features/budget/spendFigures';
import { AgentsPanel } from '../../../../../../../features/impact/components/ImpactStudio/AgentsPanel';
import { ImpactTabs } from '../../../../../../../features/impact/components/ImpactStudio/ImpactTabs';
import { OverviewPanel } from '../../../../../../../features/impact/components/ImpactStudio/OverviewPanel';
import { impactMeta } from '../../../../../../../features/impact/impactMeta';
import { IMPACT_WINDOW_OPTIONS, impactWindowStart } from '../../../../../../../features/impact/lib';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../../../shared/components/conceptIcons';
import { StudioShell } from '../../../../../../../shared/components/StudioShell';
import type { PaneFrame } from '../../../../../../../shared/types/paneFrame';
import { OVERVIEW, overviewMetricsOf } from '../../../features/ImpactOverviewScene';
import { AGENTS_SCENE_READ, AGENTS_SCENE_ROUTING } from './agentsSceneSeed';
import type { ImpactSceneMode } from './impactSceneMode';

type Props = {
  readonly mode: ImpactSceneMode;
};

const PROVIDER: ProviderName = 'anthropic';
const SESSIONS_DONE = 14;
const RANGE_LABEL = '30 days';

const noop = (): void => undefined;
const noopAsync = async (): Promise<void> => undefined;

const overviewOf = ({ mode }: Props) =>
  mode === 'empty'
    ? { ...OVERVIEW, sessionCount: 0, sessions: [] }
    : { ...OVERVIEW, sessionCount: SESSIONS_DONE };

export const ImpactSceneBody = ({ mode }: Props) => {
  const sinceMs = useMemo(() => impactWindowStart({ windowId: 'last30', nowMs: Date.now() }), []);
  const spend = useWorkspaceSpend({ sinceMs });
  const overview = overviewOf({ mode });
  const rangeSpend = spendFigures({
    records: spend.turns.map((turn) => turn.record),
    nowMs: Date.now(),
    sinceMs,
  }).range;
  const windowPicker = (
    <SegmentedTabs
      ariaLabel="Impact window"
      options={IMPACT_WINDOW_OPTIONS}
      value="last30"
      onChange={noop}
      size="xs"
    />
  );
  const frame: PaneFrame = {
    title: 'Impact',
    meta: impactMeta({
      rangeLabel: RANGE_LABEL,
      sessionCount: overview.sessionCount,
      spentUsd: rangeSpend.usd,
    }),
    actions: null,
    toolbar: windowPicker,
    tabs: <ImpactTabs value={mode === 'agents' ? 'agents' : 'overview'} onChange={noop} />,
  };

  return (
    <StudioShell
      icon={CONCEPT_ICONS.impact}
      tone={CONCEPT_TONE.impact}
      title="Impact"
      closeLabel="Close impact"
      onClose={noop}
    >
      {() => (
        <div className="flex min-h-0 min-w-0 flex-1">
          {mode === 'spend' ? (
            <ProviderPanel
              onBack={noop}
              windowPicker={windowPicker}
              historyStartMs={null}
              rangeLabel={RANGE_LABEL}
              provider={PROVIDER}
              entry={spend.providers.find((entry) => entry.provider === PROVIDER) ?? null}
              turns={spend.turns}
              rule={spend.rules.find((rule) => rule.provider === PROVIDER) ?? null}
              rulesResult={spend.data.rules}
              telemetryResult={spend.data.telemetry}
              isLoading={false}
              onSaveLimit={noopAsync}
              onRemoveLimit={noopAsync}
              onRetryRules={noop}
              onRetryTelemetry={noop}
              onOpenSession={noop}
            />
          ) : null}
          {mode === 'agents' ? (
            <AgentsPanel
              frame={frame}
              windowId="last30"
              routing={AGENTS_SCENE_ROUTING}
              outcomes={AGENTS_SCENE_READ}
              historyStartMs={null}
            />
          ) : null}
          {mode === 'overview' || mode === 'empty' ? (
            <OverviewPanel
              frame={frame}
              requestNoun="pull requests"
              metrics={overviewMetricsOf({ overview, isLoading: false })}
              onOpenSession={noop}
              onStartSession={noop}
            />
          ) : null}
        </div>
      )}
    </StudioShell>
  );
};
