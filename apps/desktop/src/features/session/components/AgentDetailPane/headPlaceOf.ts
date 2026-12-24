import type { Session, SessionExternalTask } from '@goodboy/types';
import { sessionRowTitle } from '../../../../shared/utils/sessionTitle';

type Params = {
  readonly session: Pick<Session, 'goal'>;
  readonly tasks: ReadonlyArray<Pick<SessionExternalTask, 'identifier'>>;
  readonly branch: string | null;
};

export const headPlaceOf = ({ session, tasks, branch }: Params): string => {
  if (branch !== null && branch !== '') {
    return branch;
  }
  const { keys, title } = sessionRowTitle({ session, tasks });
  return [...keys, title].join(' ');
};
