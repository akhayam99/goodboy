import { useAppStore } from '../../../store/store';
import { tauriDatabase } from '../../../shared/lib/db';
import { readAutoLevel } from '../../../store/runtime/auto/level/readAutoLevel';
import { loadSessionById } from '../../../store/slices/sessions/loadSessionById';
import { discardUncreatedSession } from '../../../store/slices/sessions/discardUncreatedSession';
import { guidanceToSendOf } from '../../session/startRun/guidanceToSendOf';
import { holdSessionMode } from '../../session/startRun/holdSessionMode';
import { pickedRouteOf } from '../../session/startRun/pickedRouteOf';
import { startRoutedRun } from '../../session/startRun/startRoutedRun';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import type { StartShape } from '../../../store/slices/sessionDraft/state';
import type { StartKind } from '../contract/vocabulary';
import type { StartPorts } from './handlerTypes';
import { startLevelOf } from './startLevelOf';

const SHAPE_OF: Readonly<Record<StartKind, StartShape>> = {
  lead: 'autoAgent',
  leadPlan: 'preset',
  agentScout: 'autoAgent',
};

type Params = {
  readonly resolveTask: StartPorts['resolveTask'];
};

export const startPortsOf = ({ resolveTask }: Params): StartPorts => ({
  resolveTask,
  launch: async ({ sessionId, mode, startKind, preset, ask, limit, level }) => {
    const session = await loadSessionById({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId,
    });
    if (session === null) {
      throw new Error('The session is no longer here');
    }
    await holdSessionMode({ session, mode });
    const savedLevel = await readAutoLevel({ db: tauriDatabase, target: { sessionId } });
    const state = useAppStore.getState();
    const shape = SHAPE_OF[startKind];
    await startRoutedRun({
      sessionId,
      result: pickedRouteOf({ shape, ask, preset, closeness: 'adapt' }),
      level: startLevelOf({ startKind, level, savedLevel, mode }),
      limit,
      guidance: guidanceToSendOf({
        picked: null,
        workspace: workspaceInstructionsOf({ state, workspaceId: session.workspaceId }),
      }),
    });
  },
  discard: async ({ sessionId }) => {
    await discardUncreatedSession({ set: useAppStore.setState, sessionId });
  },
});
