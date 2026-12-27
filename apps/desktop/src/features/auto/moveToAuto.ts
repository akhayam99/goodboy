import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import {
  autoTreeCapUsd,
  isUsableMount,
  primaryMountIdOf,
  type PickableMount,
} from '@goodboy/core/auto';
import { liveEventsOf } from '@goodboy/core/session-import';
import type { Database } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import {
  brandId,
  type AgentId,
  type AttachmentInput,
  type AutoTreeId,
  type MessageAttachment,
  type ProviderId,
  type SessionId,
  type TurnEvent,
  type WorkspaceId,
} from '@goodboy/types';
import { tauriDatabase } from '../../shared/lib/db';
import { pausingSessionCapOf } from '../budget/pausingSessionCapOf';
import { workspaceInstructionsOf } from '../../shared/utils/workspaceInstructionsOf';
import { useAppStore } from '../../store';
import { writeRunGuidance } from '../../store/runtime/runGuidance/writeRunGuidance';
import { adoptAgent, type AdoptOutcome } from '../../store/runtime/auto/adoptAgent';
import { storeAutoImages } from '../../store/runtime/auto/storeAutoImages';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { fullTranscriptOf } from '../../store/slices/transcripts/fullTranscriptOf';
import { AGENT_KIND_META, classifyAgent } from '../session/agent-kind';
import { isTurnStateLive } from '../session/agent-lifecycle';
import { lastReplyOf } from '../session/lastReplyOf';
import { invokeAgentList } from '../workflows/workflows';
import { autoDefaultRouting } from './autoDefaultRouting';
import { currentAutoDrivePort } from './autoDrivePort';
import { runDefaultLimitOf } from '../../store/slices/workflows/runLimit/runDefaultLimitOf';

const GONE_MESSAGE = 'This agent is no longer in the session.';
const DEFAULT_EFFORT = 'medium';
const DEFAULT_PROVIDER = 'anthropic';
const DEFAULT_MODEL = 'default';

export type MoveToAutoParams = Readonly<{
  db?: Database;
  sessionId: SessionId;
  agentId: AgentId;
  instruction: string;
  attachments?: ReadonlyArray<AttachmentInput>;
  guidance?: string | null;
  routing?: Readonly<{ provider: ProviderId; model: string; effort: string }>;
}>;

export type MoveToAutoResult = AdoptOutcome;

type MountLabelParams = {
  readonly mounts: ReadonlyArray<PickableMount>;
};

const mountLabelOf = ({ mounts }: MountLabelParams): string | null => {
  const usable = mounts.filter((mount) => isUsableMount({ mount }));
  return usable.length === 0
    ? null
    : usable.map((mount) => `${mount.mountName} on ${mount.branch}`).join(', ');
};

type DriveAtOnceParams = {
  readonly treeId: AutoTreeId;
  readonly sessionId: SessionId;
};

const driveAtOnce = async ({ treeId, sessionId }: DriveAtOnceParams): Promise<void> => {
  const port = currentAutoDrivePort();
  if (port === null) {
    return;
  }
  try {
    await port({ treeId });
  } catch (error) {
    await useAppStore.getState().reportError({
      recovery: CHECK_STATE,
      title: "The Lead didn't start right away",
      error,
      sessionId,
    });
  }
};

export const moveToAuto = async ({
  db = tauriDatabase,
  sessionId,
  agentId,
  instruction,
  attachments = [],
  guidance,
  routing: pickedRouting,
}: MoveToAutoParams): Promise<MoveToAutoResult> => {
  const state = useAppStore.getState();
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((entry) => entry.id === agentId);
  const session = sessionById(state.sessions, sessionId);
  if (agent === undefined || session === undefined) {
    return { kind: 'failed', message: GONE_MESSAGE };
  }
  const kind = classifyAgent({ agent, override: state.agentKindOverride[agentId] ?? null });
  const mounts = (await state.loadSessionMounts({ sessionId })).map((view): PickableMount => ({
    id: view.id,
    mountName: view.mountName,
    branch: view.branch,
    projectId: view.projectId,
    worktreePath: view.worktreePath,
    revision: view.revision,
    isAttached: view.isAttached,
    diskState: view.diskState,
  }));
  const routing = pickedRouting ?? autoDefaultRouting({ state, sessionId });
  const workspaceId = brandId<WorkspaceId>({ value: session.workspaceId });
  const capUsd = autoTreeCapUsd({
    sessionCapUsd: pausingSessionCapOf({ budget: state.sessionBudgets[sessionId] }),
    workspaceLimitUsd: runDefaultLimitOf({ state: useAppStore.getState(), workspaceId }),
  });
  let images: ReadonlyArray<MessageAttachment>;
  try {
    images = await storeAutoImages({ sessionId, images: attachments });
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
  let events: ReadonlyArray<TurnEvent>;
  try {
    events = liveEventsOf({
      events: await fullTranscriptOf({ get: useAppStore.getState, agentId }),
    });
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
  const outcome = await adoptAgent({
    db,
    sessionId,
    sourceAgentId: agentId,
    source: {
      kind,
      roleLabel: AGENT_KIND_META[kind].label,
      isTurnLive: isTurnStateLive({ turnState: state.agentTurnState[agentId] }),
      goal: events.find((event) => event.kind === 'user_text')?.text ?? '',
      lastReply: lastReplyOf({ events }) ?? '',
      mountLabel: mountLabelOf({ mounts }),
      provider: state.agentProviderOverride[agentId] ?? agent.providerOverride ?? DEFAULT_PROVIDER,
      model: state.agentModelOverride[agentId] ?? agent.modelOverride ?? DEFAULT_MODEL,
      effort: state.agentEffortOverride[agentId] ?? agent.effort ?? DEFAULT_EFFORT,
    },
    instruction,
    images,
    autoRouting: routing,
    primaryMountId: primaryMountIdOf({ agentMountId: agent.mountId ?? null, mounts }),
    capUsd,
    nowMs: Date.now(),
    newId: () => crypto.randomUUID(),
  });
  if (outcome.kind === 'adopted' || outcome.kind === 'exists') {
    const text =
      guidance ??
      (outcome.kind === 'adopted' ? workspaceInstructionsOf({ state, workspaceId }) : '');
    if (text.trim() !== '') {
      await writeRunGuidance({
        db,
        workspaceId,
        agentId: outcome.autoAgentId,
        text,
      });
    }
    const agents = await invokeAgentList(sessionId);
    useAppStore.setState((current) => ({
      sessionPhaseRuns: { ...current.sessionPhaseRuns, [sessionId]: agents },
    }));
    await useAppStore.getState().loadAutoTrees({ sessionId });
  }
  if (outcome.kind === 'adopted') {
    await driveAtOnce({ treeId: outcome.treeId, sessionId });
  }
  return outcome;
};
