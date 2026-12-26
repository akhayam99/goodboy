import type { ResolveCommentOutcome } from '../../resolve/commentProjection';
import type { WaitingResult } from '../components/DiffView/types';
import type { NoteFixGroup } from './noteFixes';

type Params = {
  readonly group: NoteFixGroup;
  readonly outcome: ResolveCommentOutcome | null;
};

export const waitingOf = ({ group, outcome }: Params): WaitingResult | null => {
  if (group === 'needs') {
    return 'question';
  }
  if (group === 'failed') {
    return 'failed';
  }
  if (group !== 'ready') {
    return null;
  }
  return outcome === 'answer' ? 'answer' : 'fix';
};
