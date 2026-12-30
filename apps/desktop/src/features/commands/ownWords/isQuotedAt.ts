import type { quotedSpansOf } from './quotedSpansOf';

type Params = {
  readonly at: number;
  readonly quoted: ReturnType<typeof quotedSpansOf>;
};

export const isQuotedAt = ({ at, quoted }: Params): boolean =>
  quoted.some(({ from, to }) => at > from && at < to);
