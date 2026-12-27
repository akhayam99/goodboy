import { formatDate } from '../../shared/utils/time/formatDate';

type Params = {
  readonly endsAt: string;
};

const DAY_LENGTH = 10;

export const connectEndDateOf = ({ endsAt }: Params): string =>
  formatDate({ at: `${endsAt.slice(0, DAY_LENGTH)}T12:00:00` });
