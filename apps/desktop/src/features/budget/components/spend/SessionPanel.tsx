import type { SessionId } from '@goodboy/types';
import { OpenSessionButton } from '../../../../shared/components/OpenSessionButton';
import type { ReactNode } from 'react';
import { ErrorStrip, PaneShell, StatCardsSkeleton, TruncatedText } from '@goodboy/ui';
import { failedReadsOf } from '../../../../shared/utils/failedReadsOf';
import { NAMES } from '../../../../shared/utils/names';
import { useStudioBack } from '../../../../shared/hooks/useStudioBack';
import type { QueryResult } from '../../../../shared/types/queryResult';
import type { WorkspaceTurn } from './lib';
import { HistoryStartNote } from '../../../../shared/components/HistoryStartNote';
import { SessionBudgetContent } from './SessionBudgetContent';

type Props = {
  readonly onBack: () => void;
  readonly windowPicker: ReactNode;
  readonly historyStartMs: number | null;
  readonly sessionId: SessionId;
  readonly goal: string;
  readonly isCurrent: boolean;
  readonly turns: ReadonlyArray<WorkspaceTurn>;
  readonly telemetryResult: QueryResult<void>;
  readonly budgetResult: QueryResult<void>;
  readonly isLoading: boolean;
  readonly onOpened: () => void;
  readonly onRetryTelemetry: () => void;
  readonly onRetryBudget: () => void;
  readonly onOpenSession: (sessionId: SessionId) => void;
};

export const SessionPanel = ({
  onBack,
  windowPicker,
  historyStartMs,
  sessionId,
  goal,
  isCurrent,
  turns,
  telemetryResult,
  budgetResult,
  isLoading,
  onOpened,
  onRetryTelemetry,
  onRetryBudget,
  onOpenSession,
}: Props) => {
  const back = useStudioBack({ word: NAMES.spend, onBack });
  const failed = failedReadsOf({
    reads: [
      { label: 'session telemetry', error: telemetryResult.error },
      { label: 'session budget', error: budgetResult.error },
    ],
  });
  const retryFailed = () => {
    if (telemetryResult.error !== null) {
      onRetryTelemetry();
    }
    if (budgetResult.error !== null) {
      onRetryBudget();
    }
  };
  return (
    <PaneShell
      scroll="body"
      back={back}
      title={<TruncatedText>{goal}</TruncatedText>}
      meta={isCurrent ? 'Current session' : 'Session spend'}
      actions={<OpenSessionButton sessionId={sessionId} onOpened={onOpened} variant="secondary" />}
    >
      <div className="flex min-w-0">{windowPicker}</div>
      <HistoryStartNote startMs={historyStartMs} kept="spend" />
      <ErrorStrip labels={failed.labels} error={failed.error} onRetry={retryFailed} />
      {isLoading && <StatCardsSkeleton label="Loading budget data" />}
      <SessionBudgetContent turns={turns} sessionId={sessionId} onOpenSession={onOpenSession} />
    </PaneShell>
  );
};
