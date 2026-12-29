import { exactGrantOf } from '@goodboy/core/permissions';
import type { AgentId, SessionId } from '@goodboy/types';
import { askReader } from '../../../shared/platform/askReader';
import type { AppStore } from '../../store';
import { isCutInput } from './isCutInput';
import { isReadingAgentOf } from './isReadingAgentOf';
import { shownToolModeOf } from './shownToolModeOf';

type ReadOnlyParams = {
  readonly state: Pick<
    AppStore,
    'sessions' | 'sessionPhaseRuns' | 'workspaces' | 'workspaceValues' | 'autoTreeViews'
  >;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

type Params = ReadOnlyParams & {
  readonly toolName: string;
  readonly input: unknown;
};

const NO_TARGET =
  "This request doesn't say what it would act on, so you can't allow it. Deny it and tell the agent why.";

const CUT =
  "Goodboy kept only a part of this request, so you can't allow it. Deny it and ask the agent for a shorter one.";

const READ_ONLY =
  "You can't allow this one while the session is Read only. Run it in the terminal, or switch the session to Ask first.";

export const READS_ONLY =
  "This agent only reads, so your yes wouldn't reach it. Deny it, or give the work to an agent that writes.";

const isReadOnlyAgent = ({ state, sessionId, agentId }: ReadOnlyParams): boolean => {
  if (sessionId === null) {
    return false;
  }
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  if (agent?.kind === 'auto') {
    return false;
  }
  return shownToolModeOf({ state, sessionId }) === 'plan';
};

export const onceRefusalOf = ({
  state,
  sessionId,
  agentId,
  toolName,
  input,
}: Params): string | null => {
  if (isCutInput({ input })) {
    return CUT;
  }
  const grant = askReader().oncePatternText({ toolName, input });
  if (grant === null) {
    return NO_TARGET;
  }
  const toolClass = askReader().toolClassOf({ toolName });
  if (toolClass !== 'read' && isReadingAgentOf({ state, sessionId, agentId })) {
    return READS_ONLY;
  }
  if (exactGrantOf({ grant }) === null || toolClass === 'read' || toolClass === 'other') {
    return null;
  }
  return isReadOnlyAgent({ state, sessionId, agentId }) ? READ_ONLY : null;
};
