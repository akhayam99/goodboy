import { DEFAULT_DUE_HOUR } from './parse/captureParseConstants';

type Params = {
  readonly now: number;
};

export const captureDefaultDueOf = ({ now }: Params): number => {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    DEFAULT_DUE_HOUR,
    0,
  ).getTime();
};
