import { useState } from 'react';
import { OctagonX } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../../store';
import { CHECK_STATE } from '../../../../../../../store/slices/notifications/errorRecovery';
import { BulkSelectionBar } from '../../../../../../../shared/components/BulkSelectionBar';
import { NAMES } from '../../../../../../../shared/utils/names';
import { pluralize } from '../../../../../../../shared/utils/pluralize';
import type { SessionRun } from '../../../../../sessionRunsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly runs: ReadonlyArray<SessionRun>;
  readonly total: number;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
};

export const RunsBulkBar = ({ sessionId, runs, total, onClear, onSelectAll }: Props) => {
  const cancelCurrentTurn = useAppStore((state) => state.cancelCurrentTurn);
  const reportError = useAppStore((state) => state.reportError);
  const [isBusy, setIsBusy] = useState(false);
  const stoppable = runs.filter((run) => run.kind === 'agent' && run.isInProgress);

  const onStop = async () => {
    setIsBusy(true);
    try {
      for (const run of stoppable) {
        await cancelCurrentTurn(sessionId, run.open.agentId, 'user');
      }
      onClear();
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: `Couldn't stop ${pluralize(stoppable.length, 'run')}`,
        error,
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <BulkSelectionBar
      count={runs.length}
      total={total}
      isBusy={isBusy}
      onClear={onClear}
      onSelectAll={onSelectAll}
      verbs={[
        {
          id: 'stop',
          label: NAMES.stop,
          ariaLabel: 'Stop selected runs',
          title:
            stoppable.length === 0
              ? 'None of the selected runs is working.'
              : `Stops ${pluralize(stoppable.length, 'working run')}.`,
          icon: <OctagonX size={ICON_SIZE.row} aria-hidden />,
          isBusy,
          isDisabled: isBusy || stoppable.length === 0,
          onRun: () => void onStop(),
        },
      ]}
    />
  );
};
