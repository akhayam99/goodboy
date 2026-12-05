import type { SessionId } from '@goodboy/types';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../../store';
import type { SessionRun } from '../../../sessionRunsOf';

type Params = {
  readonly sessionId: SessionId;
};

type RunParams = {
  readonly run: SessionRun;
};

export type RunVerbPress = {
  readonly press: (params: RunParams) => void;
  readonly isBusy: (params: RunParams) => boolean;
};

export const useRunVerbPress = ({ sessionId }: Params): RunVerbPress => {
  const continueStoppedAgent = useAppStore((state) => state.continueStoppedAgent);
  const pending = usePendingAction({ sessionId });

  return {
    press: ({ run }) => {
      if (run.verb === null) {
        return;
      }
      const { agentId } = run.verb;
      void pending.run({
        key: run.id,
        failureTitle: "Couldn't continue the agent",
        task: () => continueStoppedAgent({ sessionId, agentId }),
      });
    },
    isBusy: ({ run }) => pending.pendingKeys.has(run.id),
  };
};
