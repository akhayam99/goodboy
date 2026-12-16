import { useAppStore } from '../../store';
import { branchPlace, sessionPlace } from '../../store/slices/navigation/place';
import { openDestination } from '../../shared/navigation/openDestination';
import type { AnswerTarget } from '../commands/answer';

type Params = {
  readonly target: AnswerTarget;
};

export const openAnswerTarget = ({ target }: Params): void => {
  if (target.kind === 'place') {
    openDestination({ id: target.place });
    return;
  }
  const to =
    target.kind === 'pullRequest'
      ? branchPlace({ sessionId: target.sessionId, tab: 'checks' })
      : sessionPlace({ sessionId: target.sessionId });
  useAppStore.getState().navigate({ to });
};
