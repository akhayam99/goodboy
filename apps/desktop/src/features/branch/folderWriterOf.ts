import type { Agent, MountId, SessionId } from '@goodboy/types';
import type { FolderWriter } from '../../store/slices/folder-writes/folderWriter';
import type { AppState } from '../../store/types';
import { isAgentRunningOf } from '../chat/isAgentRunningOf';
import { classifyAgent, kindWritesFiles } from '../session/agent-kind';

export type WriterState = Pick<
  AppState,
  'sessionPhaseRuns' | 'sessionProjectMounts' | 'agentTurnState' | 'sessionResolveAttempts'
>;

type Params = {
  readonly state: WriterState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

type AgentParams = Pick<Params, 'state' | 'sessionId'> & {
  readonly agent: Agent;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

const isInCopy = ({ state, sessionId, agent }: AgentParams): boolean => {
  const attempts = state.sessionResolveAttempts[sessionId];
  if (attempts === undefined) {
    return classifyAgent({ agent, override: null }) === 'resolver';
  }
  return attempts.some((attempt) => attempt.agentId === agent.id && attempt.copyPath != null);
};

const isAtWork = ({ state, sessionId, agent }: AgentParams): boolean =>
  isAgentRunningOf({ turn: state.agentTurnState[agent.id] ?? null, status: agent.status }) &&
  kindWritesFiles({ kind: classifyAgent({ agent, override: null }) }) &&
  !isInCopy({ state, sessionId, agent });

const isStarting = ({ state, agent }: Pick<AgentParams, 'state' | 'agent'>): boolean =>
  state.agentTurnState[agent.id]?.kind === 'starting';

const writerInMountOf = ({ state, sessionId, mountId }: Params): Agent | null => {
  const isOnlyFolder = (state.sessionProjectMounts[sessionId] ?? []).length === 1;
  const writers = (state.sessionPhaseRuns[sessionId] ?? NO_AGENTS).filter(
    (agent) =>
      ('mountId' in agent && agent.mountId != null ? agent.mountId === mountId : isOnlyFolder) &&
      isAtWork({ state, sessionId, agent }),
  );
  return writers.find((agent) => !isStarting({ state, agent })) ?? writers[0] ?? null;
};

export const folderWriterOf = ({ state, sessionId, mountId }: Params): FolderWriter | null => {
  const writer = writerInMountOf({ state, sessionId, mountId });
  return writer === null ? null : { sessionId, agentId: writer.id, name: writer.name };
};
