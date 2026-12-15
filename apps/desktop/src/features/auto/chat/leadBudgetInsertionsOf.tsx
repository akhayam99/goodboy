import type { AutoTreeId, SessionId } from '@goodboy/types';
import type { TranscriptInsertion } from '../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { LeadBudgetCard } from './LeadBudgetCard';
import type { LeadBudgetRaised } from './LeadBudgetRaiseForm';
import { LeadBudgetRaisedLine } from './LeadBudgetRaisedLine';
import { leadBudgetCardOf } from './leadBudgetCardOf';

export type LeadBudgetRaise = Readonly<{
  treeId: AutoTreeId;
  capUsd: number;
  atMs: number;
}>;

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly raises: ReadonlyArray<LeadBudgetRaise>;
  readonly onRaised: (params: LeadBudgetRaised) => void;
};

export const leadBudgetInsertionsOf = ({
  sessionId,
  view,
  raises,
  onRaised,
}: Params): ReadonlyArray<TranscriptInsertion> => {
  const quiet = raises
    .filter((raise) => raise.treeId === view.tree.id)
    .map((raise): TranscriptInsertion => ({
      key: `auto-budget-raised-${raise.treeId}-${raise.atMs}`,
      beforeMs: raise.atMs,
      node: <LeadBudgetRaisedLine capUsd={raise.capUsd} />,
    }));
  const card = leadBudgetCardOf({ view });
  if (card === null) {
    return quiet;
  }
  return [
    ...quiet,
    {
      key: `auto-budget-card-${card.treeId}`,
      beforeMs: null,
      node: <LeadBudgetCard card={card} sessionId={sessionId} onRaised={onRaised} />,
    },
  ];
};
