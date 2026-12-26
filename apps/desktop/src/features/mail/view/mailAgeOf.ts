import { formatSpan } from '../../../shared/utils/time/formatSpan';

type Params = {
  readonly at: number;
  readonly now: number;
};

export const mailAgeOf = ({ at, now }: Params): string => {
  const span = formatSpan({ from: at, to: now });
  return span.endsWith('s') ? 'now' : span;
};
