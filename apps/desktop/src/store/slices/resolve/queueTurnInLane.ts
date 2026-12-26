import { listResolveAttempts, listResolveCandidates } from '@goodboy/db';
import type { AgentId, ResolveAttempt, SessionId } from '@goodboy/types';
import { classifyAgent } from '../../../features/session/agent-kind';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  attemptLanePathOf,
  attemptOfCandidate,
  laneHolderOf,
  readyFixBlocking,
} from './resolveLane';
import { resumableResolveThreadIds } from './resumableResolveThreadIds';
import type { AppStore } from '../../store';

type LaneTurnState = Pick<
  AppStore,
  'sessionPhaseRuns' | 'agentKindOverride' | 'sessionResolveThreads' | 'recordResolveAttempt'
>;

type Params = {
  readonly get: () => LaneTurnState;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly content: string;
  readonly threadIds: ReadonlyArray<string> | undefined;
  readonly hasAttachments?: boolean;
};

const ATTACHMENTS_REFUSED =
  "Attachments can't wait in line. Send this again when the agent ahead has finished.";

type ReadyParams = Pick<Params, 'sessionId' | 'agentId'> & {
  readonly attempts: ReadonlyArray<ResolveAttempt>;
  readonly worktreePath: string;
  readonly threadIds: ReadonlyArray<string>;
};

const waitsForDecision = async ({
  sessionId,
  agentId,
  attempts,
  worktreePath,
  threadIds,
}: ReadyParams): Promise<boolean> => {
  const candidates = await listResolveCandidates({ db: tauriDatabase, sessionId });
  const others = candidates
    .filter(
      (candidate) =>
        attemptOfCandidate({ attempts, candidateId: candidate.id })?.agentId !== agentId,
    )
    .map((candidate) => ({ candidate }));
  return readyFixBlocking({ candidates: others, attempts, worktreePath, threadIds }) !== null;
};

export const queueTurnInLane = async ({
  get,
  sessionId,
  agentId,
  content,
  threadIds,
  hasAttachments = false,
}: Params): Promise<boolean> => {
  const state = get();
  const agents = state.sessionPhaseRuns[sessionId] ?? [];
  const agent = agents.find((item) => item.id === agentId);
  if (
    agent === undefined ||
    classifyAgent({ agent, override: state.agentKindOverride[agentId] ?? null }) !== 'resolver'
  ) {
    return false;
  }
  const attempts = await listResolveAttempts({ db: tauriDatabase, sessionId });
  const own = attempts.filter((attempt) => attempt.agentId === agentId);
  const latest = own.at(-1);
  const worktreePath = latest === undefined ? null : attemptLanePathOf({ attempt: latest });
  if (latest === undefined || worktreePath === null) {
    return false;
  }
  const holder = laneHolderOf({ attempts, agents, worktreePath });
  if (holder?.agentId === agentId) {
    return false;
  }
  const canWait = latest.batchId !== null && (threadIds !== undefined || latest.copyPath === null);
  const isHeld =
    holder !== null ||
    (canWait &&
      (await waitsForDecision({
        sessionId,
        agentId,
        attempts,
        worktreePath,
        threadIds: threadIds ?? latest.threadIds,
      })));
  if (!isHeld) {
    return false;
  }
  if (hasAttachments) {
    throw new Error(ATTACHMENTS_REFUSED);
  }
  const waiting = latest.phase === 'queued' ? latest : null;
  const claimed =
    threadIds ??
    resumableResolveThreadIds({ rows: state.sessionResolveThreads[sessionId] ?? [], agent });
  await get().recordResolveAttempt({
    sessionId,
    agent,
    provider: latest.provider,
    model: latest.model,
    effort: latest.effort,
    instructions: waiting?.instructions == null ? content : `${waiting.instructions}\n\n${content}`,
    phase: 'queued',
    mountTarget: latest.mountTarget,
    threadIds: [...new Set([...(waiting?.threadIds ?? []), ...claimed])],
  });
  return true;
};
