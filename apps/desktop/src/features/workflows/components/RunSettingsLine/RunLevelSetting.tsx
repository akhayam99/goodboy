import type { SessionId, WorkflowRun } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { LevelChip } from '../../../auto/level/LevelChip';
import { LEVEL_PICK_FAILED } from '../../../../shared/utils/levelPickCopy';
import { useAutonomyPick } from '../../hooks/useAutonomyPick';
import { runLevelOf } from '../../runAutonomy';

type Props = {
  readonly sessionId: SessionId;
  readonly run: WorkflowRun;
};

export const RunLevelSetting = ({ sessionId, run }: Props) => {
  const setWorkflowRunAutonomy = useAppStore((state) => state.setWorkflowRunAutonomy);
  const reportError = useAppStore((state) => state.reportError);
  const current = runLevelOf({ autoRun: run.autoRun, autonomy: run.rulesSnapshot?.autonomy });
  const { isBusy, pick } = useAutonomyPick({
    current,
    save: ({ next }) => setWorkflowRunAutonomy(sessionId, run.id, next),
    onFailure: ({ failure }) =>
      void reportError({
        recovery: NOTHING_CHANGED,
        title: LEVEL_PICK_FAILED,
        error: failure,
        sessionId,
      }),
  });
  return (
    <LevelChip
      value={current}
      reach={null}
      isDisabled={isBusy}
      hasShortcut={false}
      onPick={({ next }) => void pick({ next })}
    />
  );
};
