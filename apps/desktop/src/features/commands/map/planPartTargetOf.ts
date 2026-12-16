import type { PlanPartActionTarget } from '../../actions/types';
import { planPartRows } from '../../plans/planPartRows';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly planId: string;
  readonly part: number;
};

const NO_ASKERS: ReadonlySet<never> = new Set();

export const planPartTargetOf = ({ state, planId, part }: Params): PlanPartActionTarget | null => {
  for (const [sessionId, plans] of Object.entries(state.sessionPlans)) {
    const plan = plans.find((candidate) => candidate.id === planId);
    if (plan === undefined) {
      continue;
    }
    const session = sessionById(state.sessions, sessionId);
    if (session === undefined) {
      return null;
    }
    const rows = planPartRows({
      plan,
      agents: state.sessionPhaseRuns[session.id] ?? [],
      askingAgentIds: NO_ASKERS,
    });
    const row = rows.find((candidate) => candidate.index === part - 1);
    return row === undefined
      ? null
      : {
          kind: 'planPart',
          sessionId: session.id,
          planId: plan.id,
          index: row.index,
          instructions: row.instructions,
          agentId: row.agentId,
        };
  }
  return null;
};
