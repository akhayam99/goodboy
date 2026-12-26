import { useCallback, useMemo } from 'react';
import type { BudgetAlert, ProviderBudgetStatus } from '@goodboy/types';
import {
  EMPTY_ARRAY,
  useAppStore,
  useDormantSpend,
  useSessions,
  useTelemetryForSessions,
} from '../../../../store';
import { spendSources } from '../../../../shared/utils/spendSources';
import type { ProviderSpendEntry } from '../../../../store';
import type { SessionSpend, WorkspaceTurn } from '../../components/spend/lib';
import { totalUsd } from '../../spendFigures';
import { useProviderCaps, type ProviderCaps } from '../useProviderCaps';
import { useBudgetData, type BudgetData } from '../useBudgetData';

type Params = {
  readonly sinceMs: number | null;
};

export type ProviderBudgetEntry = ProviderSpendEntry & {
  readonly budget: ProviderBudgetStatus | null;
};

export type WorkspaceSpend = ProviderCaps & {
  readonly providers: ReadonlyArray<ProviderBudgetEntry>;
  readonly sessions: ReadonlyArray<SessionSpend>;
  readonly turns: ReadonlyArray<WorkspaceTurn>;
  readonly alerts: ReadonlyArray<BudgetAlert>;
  readonly data: BudgetData;
  readonly dismissAlert: (alertId: string) => void;
};

const EMPTY_SPEND = EMPTY_ARRAY as ReadonlyArray<ProviderSpendEntry>;
const EMPTY_STATUSES = {} as const;

export const useWorkspaceSpend = ({ sinceMs }: Params): WorkspaceSpend => {
  const sessions = useSessions();
  const currentSessionId = useAppStore((s) => s.currentSessionId);
  const telemetryMap = useTelemetryForSessions({ sessions });
  const dormant = useDormantSpend();
  const storedProviders = useAppStore((s) => s.providerSpendBreakdown ?? EMPTY_SPEND);
  const budgetStatuses = useAppStore((s) => s.providerBudgetStatus ?? EMPTY_STATUSES);
  const alerts = useAppStore((s) => s.budgetAlerts);
  const { rules, saveProviderCap, removeProviderCap } = useProviderCaps();

  const dismissBudgetAlert = useAppStore((s) => s.dismissBudgetAlert);

  const sessionIds = useMemo(() => sessions.map((session) => session.id), [sessions]);
  const data = useBudgetData({ sessionIds });

  const windowedSessions = useMemo(
    () =>
      spendSources({ sessions, telemetryMap, dormant })
        .map((source) => ({
          ...source,
          records: source.records.filter(
            (record) => sinceMs === null || Date.parse(record.recordedAt) >= sinceMs,
          ),
        }))
        .filter(({ records }) => sinceMs === null || records.length > 0),
    [dormant, sessions, sinceMs, telemetryMap],
  );

  const turns = useMemo<ReadonlyArray<WorkspaceTurn>>(
    () =>
      windowedSessions.flatMap(({ sessionId, goal, isDeleted, records }) =>
        records.map((record) => ({
          record,
          sessionId,
          sessionGoal: goal,
          isSessionDeleted: isDeleted,
        })),
      ),
    [windowedSessions],
  );

  const spendSessions = useMemo<ReadonlyArray<SessionSpend>>(
    () =>
      windowedSessions
        .map(({ sessionId, goal, isDeleted, records }) => ({
          sessionId,
          goal,
          spentUsd: totalUsd({ records }),
          turnCount: records.filter((record) => record.kind === 'turn').length,
          isCurrent: sessionId === currentSessionId,
          isDeleted,
        }))
        .sort((a, b) => b.spentUsd - a.spentUsd),
    [currentSessionId, windowedSessions],
  );

  const providers = useMemo<ReadonlyArray<ProviderBudgetEntry>>(() => {
    return storedProviders.map((entry) => {
      const records = turns
        .filter((turn) => turn.record.provider === entry.provider)
        .map((turn) => turn.record);
      return {
        ...entry,
        spentUsd: totalUsd({ records }),
        budget: budgetStatuses[entry.provider] ?? null,
      };
    });
  }, [budgetStatuses, storedProviders, turns]);

  const dismissAlert = useCallback(
    (alertId: string) => {
      void dismissBudgetAlert(alertId);
    },
    [dismissBudgetAlert],
  );

  return {
    providers,
    sessions: spendSessions,
    turns,
    alerts,
    rules,
    data,
    dismissAlert,
    saveProviderCap,
    removeProviderCap,
  };
};
