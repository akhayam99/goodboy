import type { ProviderName, SessionId } from '@goodboy/types';
import { SectionHeader, PaneShell } from '@goodboy/ui';
import { HistoryStartNote } from '../../../budget/components/spend/HistoryStartNote';
import { SpendSection } from '../../../budget/components/spend/SpendSection';
import type { WorkspaceSpend } from '../../../budget/hooks/useWorkspaceSpend';
import type { ImpactMetrics } from '../../hooks/useImpactMetrics';
import { EfficiencySection } from './EfficiencySection';
import { SessionSpendRows } from './SessionSpendRows';
import type { PaneFrame } from '../../../../shared/types/paneFrame';

type Props = {
  readonly frame: PaneFrame;
  readonly spend: WorkspaceSpend;
  readonly metrics: ImpactMetrics;
  readonly historyStartMs: number | null;
  readonly onSelectProvider: (provider: ProviderName) => void;
  readonly onSelectSession: (sessionId: SessionId) => void;
};

export const SpendPanel = ({
  frame,
  spend,
  metrics,
  historyStartMs,
  onSelectProvider,
  onSelectSession,
}: Props) => (
  <PaneShell scroll="body" page="impact" {...frame}>
    <HistoryStartNote startMs={historyStartMs} kept="spend" />
    <SpendSection
      providers={spend.providers}
      alerts={spend.alerts}
      rulesResult={spend.data.rules}
      alertsResult={spend.data.alerts}
      telemetryResult={spend.data.telemetry}
      isLoading={
        spend.data.loading.rules || spend.data.loading.alerts || spend.data.loading.telemetry
      }
      onDismissAlert={spend.dismissAlert}
      onSelectProvider={onSelectProvider}
      onRetryRules={() => spend.data.retry('rules')}
      onRetryAlerts={() => spend.data.retry('alerts')}
      onRetryTelemetry={() => spend.data.retry('telemetry')}
    />
    <EfficiencySection
      cacheEfficiency={metrics.cacheEfficiency}
      nudges={metrics.nudges}
      isLoading={metrics.loading.efficiency}
      onRetry={() => metrics.retry('efficiency')}
    />
    {spend.sessions.length > 0 ? (
      <section className="flex flex-col gap-tight">
        <SectionHeader label="Sessions by spend" headingLevel={2} />
        <SessionSpendRows sessions={spend.sessions} onSelectSession={onSelectSession} />
      </section>
    ) : null}
  </PaneShell>
);
