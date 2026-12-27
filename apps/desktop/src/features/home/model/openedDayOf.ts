import type { Session } from '@goodboy/types';
import { dayStartOf } from '../../calendar/dayStartOf';

type Params = {
  readonly sessions: ReadonlyArray<Pick<Session, 'lastOpenedAt'>>;
  readonly now: number;
};

export const openedDayOf = ({ sessions, now }: Params): number | null => {
  const today = dayStartOf({ at: now });
  const opened = sessions
    .flatMap(({ lastOpenedAt }) => (lastOpenedAt == null ? [] : [Date.parse(lastOpenedAt)]))
    .filter((at) => Number.isFinite(at) && at < today);
  return opened.length === 0 ? null : dayStartOf({ at: Math.max(...opened) });
};
