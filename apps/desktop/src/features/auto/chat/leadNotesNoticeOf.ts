import type { SummarizerRound } from '../../../store/slices/summaries/state';

type Params = Readonly<{
  round: SummarizerRound | null;
  dismissedGoal: string | null;
}>;

export type LeadNotesNotice = Readonly<{
  isUpdated: boolean;
  newGoal: string | null;
}>;

export const leadNotesNoticeOf = ({ round, dismissedGoal }: Params): LeadNotesNotice => {
  if (round === null) {
    return { isUpdated: false, newGoal: null };
  }
  const { goal, decisions, summary } = round.changed;
  return {
    isUpdated: goal || decisions > 0 || summary,
    newGoal: round.newGoal !== undefined && round.newGoal !== dismissedGoal ? round.newGoal : null,
  };
};
