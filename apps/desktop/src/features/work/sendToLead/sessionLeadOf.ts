import type { SessionId } from '@goodboy/types';
import type { EndedRunIdsState } from '../../../store/slices/session-view/settle/endedRunIdsOf';
import { endedLeadIdsOf } from '../../../store/slices/work/endedLeadIdsOf';
import type { WorkState } from '../../../store/slices/work/state';
import { workRowsOf } from '../workRowsOf';
import { leadCandidatesOf, type LeadCandidate } from './leadCandidatesOf';

export type SessionLeadState = EndedRunIdsState & Pick<WorkState, 'workLeads'>;

type Params = Readonly<{
  state: SessionLeadState;
  sessionId: SessionId;
}>;

const NO_TURNS = {};

export const sessionLeadOf = ({ state, sessionId }: Params): LeadCandidate | null => {
  const leads = state.workLeads;
  const endedAgentIds = new Set(endedLeadIdsOf({ state, leads }));
  const choice = leadCandidatesOf({
    rows: workRowsOf({ leads, runTurns: NO_TURNS, questions: [], endedAgentIds, filter: 'open' })
      .rows,
    item: { sessionId, projectId: null, branch: null, holderAgentId: null, holdReason: '' },
  });
  switch (choice.kind) {
    case 'one':
      return choice.candidate;
    case 'pick':
      return choice.candidates[0] ?? null;
    case 'none':
      return null;
    default: {
      const exhaustive: never = choice;
      return exhaustive;
    }
  }
};
