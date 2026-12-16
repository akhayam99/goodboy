import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const agentEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) => {
      const projectId = session.activeProjectId ?? state.sessionActiveProject[session.id] ?? null;
      return (state.sessionPhaseRuns[session.id] ?? [])
        .filter((agent) => agent.deletedAt == null)
        .map((agent): IndexEntry => {
          const role = state.agentKindOverride[agent.id] ?? agent.kind ?? 'agent';
          return {
            value: agent.id,
            label: role,
            secondary: [agent.name, agent.outputSummary ?? '', session.goal].filter(
              (text) => text.length > 0,
            ),
            detail: `${role} · ${session.goal}`,
            sessionId: session.id,
            projectId,
            activityAt: activityOf({ iso: agent.startedAt ?? agent.lastFinishedAt }),
          };
        });
    });
