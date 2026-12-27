import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { SegmentedTabs, inlineMarkdownText } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { StudioShell } from '../../../../shared/components/StudioShell';
import { useAppStore, sessionPlace } from '../../../../store';
import type { PaneFrame } from '../../../../shared/types/paneFrame';
import { ProviderPanel } from '../../../budget/components/spend/ProviderPanel';
import { SessionPanel } from '../../../budget/components/spend/SessionPanel';
import { useWorkspaceSpend } from '../../../budget/hooks/useWorkspaceSpend';
import { useImpactMetrics } from '../../hooks/useImpactMetrics';
import { useImpactRouting } from '../../hooks/useImpactRouting';
import { useModelOutcomes } from '../../hooks/useModelOutcomes';
import { useWorkspaceRequestNoun } from '../../hooks/useWorkspaceRequestNoun';
import {
  IMPACT_WINDOW_OPTIONS,
  impactScopeOf,
  type SavedImpactScope,
  impactTabOf,
  impactWindowStart,
  type ImpactScope,
  type ImpactTab,
  type ImpactWindowId,
} from '../../lib';
import { AgentsPanel } from './AgentsPanel';
import { ImpactTabs } from './ImpactTabs';
import { OverviewPanel } from './OverviewPanel';
import { SpendPanel } from './SpendPanel';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly initialScope?: SavedImpactScope;
  readonly onScopeChange?: (scope: ImpactScope) => void;
  readonly onClose: () => void;
};

const SPEND_SCOPE: ImpactScope = { kind: 'spend' };

export const ImpactStudio = ({ workspaceId, initialScope, onScopeChange, onClose }: Props) => {
  const [windowId, setWindowId] = useState<ImpactWindowId>('last30');
  const [scope, setScopeState] = useState<ImpactScope>(() =>
    impactScopeOf({ scope: initialScope }),
  );
  const setScope = useCallback(
    (next: ImpactScope) => {
      setScopeState(next);
      onScopeChange?.(next);
    },
    [onScopeChange],
  );
  const navigate = useAppStore((state) => state.navigate);
  const metrics = useImpactMetrics({ workspaceId, windowId });
  const routing = useImpactRouting({ workspaceId, windowId, isOpen: scope.kind === 'agents' });
  const outcomes = useModelOutcomes({ workspaceId, windowId, isOpen: scope.kind === 'agents' });
  const requestNoun = useWorkspaceRequestNoun({ workspaceId });
  const sinceMs = useMemo(() => impactWindowStart({ windowId, nowMs: Date.now() }), [windowId]);
  const spend = useWorkspaceSpend({ sinceMs });
  const openSession = useCallback(
    (sessionId: SessionId) => {
      navigate({ to: sessionPlace({ sessionId }) });
      onClose();
    },
    [onClose, navigate],
  );
  const selectTab = useCallback((tab: ImpactTab) => setScope({ kind: tab }), [setScope]);
  const backToSpend = useCallback(() => setScope(SPEND_SCOPE), [setScope]);

  const selectedSession =
    scope.kind === 'session'
      ? (spend.sessions.find((session) => session.sessionId === scope.sessionId) ?? null)
      : null;

  useEffect(() => {
    if (scope.kind === 'session' && selectedSession === null) {
      setScope(SPEND_SCOPE);
    }
  }, [scope, selectedSession, setScope]);

  const rangeLabel = IMPACT_WINDOW_OPTIONS.find((option) => option.value === windowId)?.label ?? '';

  const isAllTime = windowId === 'all';
  const spendStartMs = isAllTime ? (metrics.overview.data?.firstSpendAtMs ?? null) : null;
  const turnsStartMs = isAllTime ? (routing.insight.data?.firstTurnAtMs ?? null) : null;

  const windowPicker = (
    <SegmentedTabs
      ariaLabel="Impact window"
      options={IMPACT_WINDOW_OPTIONS}
      value={windowId}
      onChange={setWindowId}
      size="xs"
    />
  );
  const frame: PaneFrame = {
    title: 'Impact',
    meta: null,
    actions: windowPicker,
    guide: <PageGuideButton />,
    toolbar: null,
    tabs: <ImpactTabs value={impactTabOf({ scope })} onChange={selectTab} />,
  };

  const renderDetail = (requestClose: () => void): ReactNode => {
    switch (scope.kind) {
      case 'overview':
        return (
          <OverviewPanel
            frame={frame}
            requestNoun={requestNoun}
            metrics={metrics}
            onOpenSession={openSession}
            onStartSession={() => {
              dispatchWindowEvent({ name: 'goodboy:new-session' });
              requestClose();
            }}
          />
        );
      case 'spend':
        return (
          <SpendPanel
            frame={frame}
            spend={spend}
            metrics={metrics}
            historyStartMs={spendStartMs}
            onSelectProvider={(provider) => setScope({ kind: 'provider', provider })}
            onSelectSession={(sessionId) => setScope({ kind: 'session', sessionId })}
          />
        );
      case 'agents':
        return (
          <AgentsPanel
            frame={frame}
            windowId={windowId}
            routing={routing}
            outcomes={outcomes}
            historyStartMs={turnsStartMs}
          />
        );
      case 'provider':
        return (
          <div data-record-view="" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <ProviderPanel
              onBack={backToSpend}
              windowPicker={windowPicker}
              historyStartMs={spendStartMs}
              rangeLabel={rangeLabel}
              provider={scope.provider}
              entry={spend.providers.find((entry) => entry.provider === scope.provider) ?? null}
              turns={spend.turns}
              rule={spend.rules.find((rule) => rule.provider === scope.provider) ?? null}
              rulesResult={spend.data.rules}
              telemetryResult={spend.data.telemetry}
              isLoading={spend.data.loading.rules || spend.data.loading.telemetry}
              onSaveLimit={({ capUsd, thresholdPct }) =>
                spend.saveProviderCap({ provider: scope.provider, capUsd, thresholdPct })
              }
              onRemoveLimit={() => spend.removeProviderCap({ provider: scope.provider })}
              onRetryRules={() => spend.data.retry('rules')}
              onRetryTelemetry={() => spend.data.retry('telemetry')}
              onOpenSession={openSession}
            />
          </div>
        );
      case 'session':
        return selectedSession === null ? null : (
          <div data-record-view="" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <SessionPanel
              onBack={backToSpend}
              windowPicker={windowPicker}
              historyStartMs={spendStartMs}
              sessionId={selectedSession.sessionId}
              goal={inlineMarkdownText({ text: selectedSession.goal })}
              isCurrent={selectedSession.isCurrent}
              turns={spend.turns.filter((turn) => turn.sessionId === selectedSession.sessionId)}
              telemetryResult={spend.data.telemetry}
              budgetResult={spend.data.sessionBudgets}
              isLoading={spend.data.loading.telemetry || spend.data.loading.sessionBudgets}
              onOpened={requestClose}
              onRetryTelemetry={() => spend.data.retry('telemetry')}
              onRetryBudget={() => spend.data.retry('sessionBudgets')}
              onOpenSession={openSession}
            />
          </div>
        );
      default: {
        const exhaustive: never = scope;
        return exhaustive;
      }
    }
  };

  return (
    <StudioShell
      icon={CONCEPT_ICONS.impact}
      tone={CONCEPT_TONE.impact}
      title="Impact"
      onClose={onClose}
    >
      {(requestClose) => (
        <div className="flex min-h-0 min-w-0 flex-1">{renderDetail(requestClose)}</div>
      )}
    </StudioShell>
  );
};
