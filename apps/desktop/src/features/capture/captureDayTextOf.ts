import { formatIntl } from '../../shared/utils/time/formatIntl';
import type { CaptureDraft } from './captureDraftOf';

type Params = {
  readonly draft: Pick<CaptureDraft, 'dueAt'>;
  readonly now: number;
};

export const captureDayTextOf = ({ draft, now }: Params): string | null => {
  const { dueAt } = draft;
  if (dueAt === null || new Date(dueAt).toDateString() === new Date(now).toDateString()) {
    return null;
  }
  const isThisYear = new Date(dueAt).getFullYear() === new Date(now).getFullYear();
  return formatIntl({
    at: dueAt,
    options: {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(isThisYear ? {} : { year: 'numeric' }),
    },
  });
};
