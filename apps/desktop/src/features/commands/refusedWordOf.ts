import { isStrictConfirm } from './isStrictConfirm';

type Params = {
  readonly said: string;
  readonly spoken: string;
  readonly verb: string;
};

export const refusedWordOf = ({ said, spoken, verb }: Params): string =>
  (isStrictConfirm({ text: spoken, verb }) ? spoken : said)
    .split(/[\s.,;:!?…]/)
    .filter((word) => word !== '')
    .join(' ');
