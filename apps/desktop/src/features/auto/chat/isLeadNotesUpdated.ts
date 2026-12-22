import type { SummarizerRound } from '../../../store/slices/summaries/state';

type Params = Readonly<{
  round: SummarizerRound | null;
}>;

export const isLeadNotesUpdated = ({ round }: Params): boolean => {
  if (round === null) {
    return false;
  }
  const { changed } = round;
  return changed.goal || changed.decisions > 0 || changed.summary;
};
