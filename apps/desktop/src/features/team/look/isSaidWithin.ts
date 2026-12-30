import type { TeamMessage } from '../rows/teamSnapshot';

export type SaidRange = {
  readonly from: number;
  readonly to: number;
};

type Params = {
  readonly message: Pick<TeamMessage, 'ts'>;
  readonly range: SaidRange;
};

export const isSaidWithin = ({ message, range: { from, to } }: Params): boolean => {
  const at = Number(message.ts) * 1000;
  return at >= from && at < to;
};
