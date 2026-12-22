export const MARK_AFTER_MS = 150;

type Params = {
  readonly startedAt: number;
  readonly now: number;
};

export const markWaitOf = ({ startedAt, now }: Params): number =>
  Math.max(0, startedAt + MARK_AFTER_MS - now);
