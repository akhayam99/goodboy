import type { SessionId } from '@goodboy/types';
import type { WorkLead } from '../../../store/slices/work/state';
import { workRowsOf } from '../workRowsOf';
import { leadCandidatesOf, type LeadCandidate } from './leadCandidatesOf';

type Params = Readonly<{
  leads: ReadonlyArray<WorkLead>;
  sessionId: SessionId;
}>;

const NO_TURNS = {};

export const sessionLeadOf = ({ leads, sessionId }: Params): LeadCandidate | null => {
  const choice = leadCandidatesOf({
    rows: workRowsOf({ leads, rootTurns: NO_TURNS, filter: 'open' }).rows,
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
