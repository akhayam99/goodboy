import type { Session } from '@goodboy/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { runRowAnchorKey } from '../../components/SessionWorkspace/parts/RunsGrid/runRowAnchorKey';
import type { SessionRun } from '../../sessionRunsOf';

type Params = {
  readonly run: SessionRun;
  readonly session: Session;
  readonly rowKey: string;
};

export const useRunRowMenu = ({ run, session, rowKey }: Params) =>
  useObjectMenuTrigger({
    target:
      run.open.kind === 'run'
        ? { kind: 'runRow', sessionId: session.id, runId: run.open.runId }
        : { kind: 'agent', sessionId: session.id, agentId: run.open.agentId },
    anchorKey: runRowAnchorKey({ rowKey }),
  });
