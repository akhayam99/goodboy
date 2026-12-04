import { useAppStore } from '../../store';
import { discardUncreatedSession } from '../../store/slices/sessions/discardUncreatedSession';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { sessionProjectIdsOf } from '../session/components/ProjectBlocks/sessionProjectIdsOf';
import { leadRouteOf } from '../session/startRun/routeChoiceOf';
import { RUN_ROUTE_COPY } from '../session/startRun/runRouteCopy';
import { startRoutedRun } from '../session/startRun/startRoutedRun';
import type { LeadStartPorts } from './leadStartPorts';

export const realLeadStartPorts: LeadStartPorts = {
  taskOf: ({ sessionId }) => {
    const state = useAppStore.getState();
    const session = sessionById(state.sessions, sessionId);
    if (session === undefined || session === null) {
      return null;
    }
    return {
      workspaceId: session.workspaceId,
      slots: state.sessionSlots[sessionId] ?? [],
      projectIds: sessionProjectIdsOf({ state, sessionId }),
    };
  },
  createTask: async ({ workspaceId, goal, projectIds }) => {
    const [projectId, ...additionalProjectIds] = projectIds;
    const { session } = await useAppStore.getState().createSession({
      workspaceId,
      goal,
      ...(projectId !== undefined && { projectId }),
      ...(additionalProjectIds.length > 0 && { additionalProjectIds }),
    });
    return session.id;
  },
  startLead: async ({ sessionId, ask }) => {
    await startRoutedRun({
      sessionId,
      result: {
        route: leadRouteOf({ row: 1, why: RUN_ROUTE_COPY.why.picked }),
        ask,
        preset: null,
        role: null,
      },
    });
  },
  discardTask: async ({ sessionId }) => {
    await discardUncreatedSession({ set: useAppStore.setState, sessionId });
  },
  openTask: ({ sessionId }) => {
    useAppStore.setState({ currentSessionId: sessionId });
  },
};
