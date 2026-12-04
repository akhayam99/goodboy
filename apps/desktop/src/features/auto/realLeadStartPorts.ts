import { brandId, type WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';
import { useAppStore } from '../../store';
import { readRunGuidance } from '../../store/runtime/runGuidance/readRunGuidance';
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
  carryOf: async ({ sessionId }) => {
    const state = useAppStore.getState();
    const session = sessionById(state.sessions, sessionId);
    const view = (state.autoTreeViews[sessionId] ?? [])[0];
    if (session === undefined || session === null || view === undefined) {
      return { level: null, limitUsd: null, guidance: null };
    }
    return {
      level: view.level ?? null,
      limitUsd: view.tree.capUsd,
      guidance: await readRunGuidance({
        db: tauriDatabase,
        workspaceId: brandId<WorkspaceId>({ value: session.workspaceId }),
        agentId: view.tree.rootAgentId,
      }),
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
  startLead: async ({ sessionId, ask, carry }) => {
    await startRoutedRun({
      sessionId,
      result: {
        route: leadRouteOf({ row: 1, why: RUN_ROUTE_COPY.why.picked }),
        ask,
        preset: null,
        role: null,
      },
      level: carry.level,
      limit: carry.limitUsd === null ? null : { usd: carry.limitUsd, source: 'run' },
      guidance: carry.guidance,
    });
  },
  discardTask: async ({ sessionId }) => {
    await discardUncreatedSession({ set: useAppStore.setState, sessionId });
  },
  openTask: ({ sessionId }) => {
    useAppStore.setState({ currentSessionId: sessionId });
  },
};
