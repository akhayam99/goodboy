import type { AutoLevel } from '@goodboy/core/auto';
import {
  type AgentId,
  type AgentSourceKind,
  type AttachmentInput,
  type MountId,
  type SessionId,
} from '@goodboy/types';
import { useAppStore } from '../../../store';
import { selectMountById } from '../../../store/slices/project-mounts/selectors';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { tauriDatabase } from '../../../shared/lib/db';
import { openAgentRevealEvent } from '../../../shared/utils/openAgentReveal';
import { commentRunOf } from '../../resolve/commentRunOf';
import { presetSnapshotOf } from './presetSnapshotOf';
import { workflowNotesOf } from './workflowNotesOf';
import type { StartLimit } from '../../auto/startLimitOf';
import type { AgentKindRouting } from '../agent-kind';
import type { RunRouteResult } from './runRouteOf';
import { runRoutesKey, writeRunRoute } from './runRoutesSetting';
import { soleTurnMountIdOf } from './soleTurnMountIdOf';
import { parseAutoLevelSetting } from '../../../store/runtime/auto/level/parseAutoLevelSetting';
import { framedTextOf } from '../../../store/runtime/outsideText/framedTextOf';
import { OUTSIDE_LEAD } from '../../../store/runtime/outsideText/OUTSIDE_LEAD';
import { rememberOutsideText } from '../../../store/runtime/outsideText/rememberOutsideText';
import type { OutsideText } from '../../../store/runtime/outsideText/types';
import { restoreStartLevel } from './restoreStartLevel';

const COMMENT_RUN = 'comment_run' satisfies AgentSourceKind;

type Params = {
  readonly sessionId: SessionId;
  readonly result: RunRouteResult;
  readonly findings?: string;
  readonly routing?: AgentKindRouting | null;
  readonly level?: AutoLevel | null;
  readonly guidance?: string | null | undefined;
  readonly attachments?: ReadonlyArray<AttachmentInput>;
  readonly limit?: StartLimit | null;
  readonly sourceThreadIds?: ReadonlyArray<string>;
  readonly sourceMountId?: MountId | null;
  readonly mountId?: MountId | null;
  readonly outsideTexts?: ReadonlyArray<OutsideText>;
  readonly ownAsk?: string;
};

export type RoutedRun = Readonly<{ kind: 'lead'; agentId: AgentId }>;

export const startRoutedRun = async ({
  sessionId,
  result,
  findings = '',
  routing = null,
  level = null,
  guidance,
  attachments = [],
  limit = null,
  sourceThreadIds = [],
  sourceMountId = null,
  mountId = null,
  outsideTexts = [],
  ownAsk,
}: Params): Promise<RoutedRun> => {
  const state = useAppStore.getState();
  const session = sessionById(state.sessions, sessionId);
  if (session === undefined || session === null) {
    throw new Error('This session is no longer here');
  }
  const threadIds = [...new Set(sourceThreadIds)];
  const isFromComments = threadIds.length > 0;
  if (isFromComments && result.route.shape !== 'lead') {
    throw new Error('A run from comments starts with the Lead');
  }
  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  if (threadIds.some((threadId) => commentRunOf({ agents, threadId }) !== null)) {
    throw new Error('A comment you picked is already in a run');
  }
  const runMountId = sourceMountId ?? mountId;
  if (runMountId !== null && selectMountById({ state, sessionId, mountId: runMountId }) === null) {
    throw new Error('This branch is no longer part of the session');
  }
  const { ask, preset } = result;
  const route = { ...result.route, ask };
  const outside = await rememberOutsideText({
    get: useAppStore.getState,
    sessionId,
    texts: outsideTexts,
  });
  const said = framedTextOf({ text: ask, texts: outside?.texts ?? [], bareLead: OUTSIDE_LEAD });
  const work = findings === '' ? said.text : `${said.text}\n\n${findings}`;
  if (attachments.length > 0) {
    await state.addGoalAttachments({ type: 'session', id: sessionId }, attachments);
  }
  const rawBefore =
    level === null
      ? null
      : await state.loadWorkspaceValue({ workspaceId: session.workspaceId, key: 'auto.level' });
  const levelBefore = parseAutoLevelSetting({ raw: rawBefore }).sessions[sessionId] ?? null;
  if (level !== null) {
    await state.changeAutoLevel({
      workspaceId: session.workspaceId,
      sessionId,
      level,
    });
  }
  const leadMountId = runMountId ?? soleTurnMountIdOf({ state: useAppStore.getState(), sessionId });
  const stepLocks =
    preset === null
      ? []
      : presetSnapshotOf({ preset }).steps.flatMap(({ role: stepRole, routingLock }) =>
          stepRole === null || routingLock === null ? [] : [{ role: stepRole, routingLock }],
        );
  const agentId = await state
    .spawnAgent(sessionId, {
      kindOverride: 'auto',
      ...(leadMountId !== null && { mountId: leadMountId }),
      ownWords: ownAsk ?? said.own,
      initialPrompt: preset === null ? work : workflowNotesOf({ work, preset }),
      runRoute: route,
      focus: 'agent',
      ...(guidance !== undefined && { guidance }),
      ...(limit !== null && { limitUsd: limit.usd }),
      ...(stepLocks.length > 0 && { stepLocks }),
      ...(isFromComments && { sourceKind: COMMENT_RUN, sourceThreadIds: threadIds }),
      ...(routing !== null && {
        provider: routing.provider,
        model: routing.model,
        effort: routing.effort,
      }),
    })
    .catch(async (error: unknown) => {
      if (level !== null) {
        await restoreStartLevel({
          state,
          workspaceId: session.workspaceId,
          sessionId,
          level: levelBefore,
        }).catch((restoreError: unknown) => {
          console.error("couldn't restore the Auto level after a failed start", restoreError);
        });
      }
      throw error;
    });
  await writeRunRoute({ db: tauriDatabase, sessionId, agentId, route });
  await useAppStore.getState().loadSetting(runRoutesKey({ sessionId }));
  window.dispatchEvent(openAgentRevealEvent());
  return { kind: 'lead', agentId };
};
