import type { ProjectId, SessionId, Workflow, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { StartPorts } from '../../companion/actions/handlerTypes';
import { ACCESS_MODE } from '../../companion/actions/startSession';
import { phoneStartLimitOf } from '../../companion/actions/phoneStartLimitOf';
import type { LaunchExternalTask } from '../../inbox/launchSpecFor';
import type { StepOutcome } from '../stepOutcome';
import { startLimitUsdOf } from './startLimitUsdOf';

export type LaunchPorts = Pick<StartPorts, 'launch' | 'discard'>;

type Params = {
  readonly state: AppStore;
  readonly getState: () => AppStore;
  readonly ports: LaunchPorts;
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly goal: string;
  readonly title: string | null;
  readonly preset: Workflow | null;
  readonly externalTask: LaunchExternalTask | null;
};

export const launchNewSession = async ({
  state,
  getState,
  ports,
  workspaceId,
  projectId,
  goal,
  title,
  preset,
  externalTask,
}: Params): Promise<StepOutcome> => {
  const created: { sessionId: SessionId | null } = { sessionId: null };
  try {
    const { session } = await state.createSession({
      workspaceId,
      shouldPickFolders: true,
      goal,
      ...(projectId === null ? {} : { projectId }),
      ...(title === null ? {} : { title }),
      ...(externalTask === null ? {} : { externalTasks: [externalTask] }),
    });
    created.sessionId = session.id;
    const defaultUsd = startLimitUsdOf({ state: getState(), workspaceId });
    await ports.launch({
      sessionId: session.id,
      mode: ACCESS_MODE.askFirst,
      startKind: preset === null ? 'lead' : 'leadPlan',
      preset,
      ask: goal,
      limit: phoneStartLimitOf({ limitUsd: null, defaultUsd }),
      level: null,
    });
    return { isOk: true, touched: [{ kind: 'session', id: session.id }] };
  } catch (error) {
    console.error('[voice] session.start failed', error);
    const sessionId = created.sessionId;
    if (sessionId !== null) {
      await ports.discard({ sessionId }).catch((discardError: unknown) => {
        console.error('[voice] session.start discard failed', discardError);
      });
    }
    return { isOk: false, reason: 'The session did not start. Nothing was kept.' };
  }
};
