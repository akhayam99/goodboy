import { useCallback, useState } from 'react';
import { useAppStore } from '../../../../../store';
import { NOTHING_CHANGED } from '../../../../../store/slices/notifications/errorRecovery';
import type {
  RunRouteChange,
  RunRouteChoice,
  RunRouteTarget,
} from '../../../startRun/changeRunRoute';
import { RUN_ROUTE_COPY } from '../../../startRun/runRouteCopy';

type Params = {
  readonly target: RunRouteTarget;
};

type ChooseParams = {
  readonly choice: RunRouteChoice;
};

export type RunRouteChangeModel = Readonly<{
  isBusy: boolean;
  choose: (params: ChooseParams) => Promise<RunRouteChange | null>;
}>;

type ChangeOnceParams = ChooseParams & Params;

const changeOnce = async ({ target, choice }: ChangeOnceParams): Promise<RunRouteChange | null> => {
  try {
    const { changeRunRoute } = await import('../../../startRun/changeRunRoute');
    return await changeRunRoute({ target, choice });
  } catch (error) {
    void useAppStore.getState().reportError({
      title: RUN_ROUTE_COPY.changeFailed,
      error,
      recovery: NOTHING_CHANGED,
      sessionId: target.sessionId,
      retry: async () => (await changeOnce({ target, choice })) !== null,
    });
    return null;
  }
};

export const useRunRouteChange = ({ target }: Params): RunRouteChangeModel => {
  const [isBusy, setIsBusy] = useState(false);

  const choose = useCallback(
    async ({ choice }: ChooseParams): Promise<RunRouteChange | null> => {
      setIsBusy(true);
      try {
        return await changeOnce({ target, choice });
      } finally {
        setIsBusy(false);
      }
    },
    [target],
  );

  return { isBusy, choose };
};
