import { chosenModeOf } from '@goodboy/core/auto';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';
import { useAppStore } from '../../store';
import { readAutoLevel } from '../../store/runtime/auto/level/readAutoLevel';
import { readRunGuidance } from '../../store/runtime/runGuidance/readRunGuidance';
import { discardUncreatedSession } from '../../store/slices/sessions/discardUncreatedSession';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { sessionProjectIdsOf } from '../session/sessionProjectIdsOf';
import { holdSessionMode } from '../session/startRun/holdSessionMode';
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
      decisions: state.sessionDecisions[sessionId] ?? [],
      projectIds: sessionProjectIdsOf({ state, sessionId }),
    };
  },
  carryOf: async ({ sessionId }) => {
    const state = useAppStore.getState();
    const session = sessionById(state.sessions, sessionId);
    const view = (state.autoTreeViews[sessionId] ?? [])[0];
    if (session === undefined || session === null || view === undefined) {
      return { level: null, mode: null, limitUsd: null, guidance: null };
    }
    return {
      level: await readAutoLevel({ db: tauriDatabase, target: { sessionId } }),
      mode: chosenModeOf({ workspaceMode: null, sessionMode: session.permissionMode }),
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
  startLead: async ({ sessionId, ask, carried, carry }) => {
    const created = sessionById(useAppStore.getState().sessions, sessionId);
    if (created !== undefined && created !== null) {
      await holdSessionMode({ session: created, mode: carry.mode });
    }
    await startRoutedRun({
      sessionId,
      result: {
        route: leadRouteOf({ row: 1, why: RUN_ROUTE_COPY.why.picked }),
        ask,
        preset: null,
      },
      findings: carried,
      level: carry.level,
      limit: carry.limitUsd === null ? null : { usd: carry.limitUsd, source: 'run' },
      ...(carry.guidance !== null && { guidance: carry.guidance }),
    });
  },
  discardTask: async ({ sessionId }) => {
    await discardUncreatedSession({ set: useAppStore.setState, sessionId });
  },
  openTask: ({ sessionId }) => {
    useAppStore.setState({ currentSessionId: sessionId });
  },
};
