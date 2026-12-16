import type { AgentId, SessionId } from '@goodboy/types';
import type { TerminalTab } from '../../../shared/types/terminal';
import { isLiveSession } from '../../../shared/utils/isLiveSession';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export type TerminalHandoff =
  | {
      readonly isReady: true;
      readonly tab: TerminalTab;
      readonly agentId: AgentId;
      readonly agentName: string;
    }
  | { readonly isReady: false; readonly reason: string };

export const terminalHandoffOf = ({ state, sessionId }: Params): TerminalHandoff => {
  if (!isLiveSession({ session: sessionById(state.sessions, sessionId) })) {
    return { isReady: false, reason: 'That session is not open.' };
  }
  const tabs = state.terminalTabs[sessionId] ?? [];
  const activeId = state.activeTerminalTab[sessionId] ?? null;
  const tab =
    tabs.find((candidate) => candidate.id === activeId) ??
    (tabs.length === 1 ? tabs[0] : undefined);
  if (tab === undefined) {
    return {
      isReady: false,
      reason:
        tabs.length === 0
          ? 'That session has no terminal open.'
          : 'Open the terminal you mean first.',
    };
  }
  const runs = state.sessionPhaseRuns[sessionId] ?? [];
  const selected = state.selectedAgentId[sessionId] ?? null;
  const agent = runs.find((run) => run.id === selected) ?? runs[0];
  if (agent === undefined) {
    return { isReady: false, reason: 'That session has no agent to hand the output to.' };
  }
  return { isReady: true, tab, agentId: agent.id, agentName: agent.name };
};
