import { useAppStore } from '../../../store/store';
import { loadSessionById } from '../../../store/slices/sessions/loadSessionById';
import { discardUncreatedSession } from '../../../store/slices/sessions/discardUncreatedSession';
import { applyStartEdits } from '../../session/startRun/applyStartEdits';
import { guidanceToSendOf } from '../../session/startRun/guidanceToSendOf';
import { pickedRouteOf } from '../../session/startRun/pickedRouteOf';
import { startRoutedRun } from '../../session/startRun/startRoutedRun';
import { workspaceGuidanceOf } from '../../session/startRun/workspaceGuidanceOf';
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
    await applyStartEdits({ sessionId, mode });
    const session = await loadSessionById({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId,
    });
    if (session === null) {
      throw new Error('The session is no longer here');
    }
    const state = useAppStore.getState();
    const shape = SHAPE_OF[startKind];
    await startRoutedRun({
      sessionId,
      result: pickedRouteOf({ shape, ask, preset, closeness: 'adapt' }),
      level: startLevelOf({ startKind, level }),
      limit,
      guidance: guidanceToSendOf({
        picked: null,
        workspace: workspaceGuidanceOf({ state, workspaceId: session.workspaceId }),
      }),
    });
  },
  discard: async ({ sessionId }) => {
    await discardUncreatedSession({ set: useAppStore.setState, sessionId });
  },
});
