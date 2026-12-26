import { useAutoTreeLimit } from '../../../../auto/useAutoTreeLimit';
import { useStartRun, type StartRunModel, type UseStartRunParams } from '../useStartRun';

type LimitedRun = {
  readonly run: StartRunModel;
  readonly limit: ReturnType<typeof useAutoTreeLimit>;
};

type Params = Omit<UseStartRunParams, 'prepare' | 'settleLimit'>;

export const useLimitedRun = ({ workspaceId, sessionId, ...rest }: Params): LimitedRun => {
  const limit = useAutoTreeLimit({ workspaceId, sessionId });
  const run = useStartRun({
    workspaceId,
    sessionId,
    ...rest,
    prepare: limit.start,
    settleLimit: limit.settle,
  });
  return { run, limit };
};
